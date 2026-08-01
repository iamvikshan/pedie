/* Route huge-alignment allocations to mmap(MAP_NORESERVE) which the sandbox
 * permits, instead of glibc aligned_alloc/posix_memalign which require commit
 * and fail with ENOMEM. Track our pointers in a small table so free()/realloc()
 * on them are routed to munmap instead of glibc's heap (which would abort). */
#define _GNU_SOURCE
#include <stdlib.h>
#include <sys/mman.h>
#include <errno.h>
#include <stdint.h>
#include <string.h>
#include <dlfcn.h>
#include <pthread.h>

#define BIG_ALIGN (1UL<<31)
#define MAXTRACK 64

static struct { void *ptr; void *base; size_t total; size_t size; } tbl[MAXTRACK];
static pthread_mutex_t lk = PTHREAD_MUTEX_INITIALIZER;

static void *(*real_malloc)(size_t);
static void  (*real_free)(void*);
static void *(*real_realloc)(void*,size_t);
static void  init(void) {
    if (!real_free) {
        real_malloc  = dlsym(RTLD_NEXT, "malloc");
        real_free    = dlsym(RTLD_NEXT, "free");
        real_realloc = dlsym(RTLD_NEXT, "realloc");
    }
}

static void *big_aligned(size_t align, size_t size) {
    size_t total = size + align;
    void *base = mmap(NULL, total, PROT_READ|PROT_WRITE,
                      MAP_PRIVATE|MAP_ANONYMOUS|MAP_NORESERVE, -1, 0);
    if (base == MAP_FAILED) { errno = ENOMEM; return NULL; }
    uintptr_t aligned = ((uintptr_t)base + align - 1) & ~(uintptr_t)(align - 1);
    pthread_mutex_lock(&lk);
    for (int i = 0; i < MAXTRACK; i++) {
        if (!tbl[i].ptr) {
            tbl[i].ptr=(void*)aligned; tbl[i].base=base;
            tbl[i].total=total; tbl[i].size=size;
            pthread_mutex_unlock(&lk);
            return (void*)aligned;
        }
    }
    pthread_mutex_unlock(&lk);
    munmap(base, total); errno = ENOMEM; return NULL;
}

static int take(void *p, void **base, size_t *total, size_t *size) {
    pthread_mutex_lock(&lk);
    for (int i = 0; i < MAXTRACK; i++) {
        if (tbl[i].ptr == p) {
            *base=tbl[i].base; *total=tbl[i].total; *size=tbl[i].size;
            tbl[i].ptr=NULL;
            pthread_mutex_unlock(&lk); return 1;
        }
    }
    pthread_mutex_unlock(&lk); return 0;
}

void *aligned_alloc(size_t align, size_t size) {
    if (align >= BIG_ALIGN) return big_aligned(align, size);
    static void *(*r)(size_t,size_t);
    if (!r) r = dlsym(RTLD_NEXT, "aligned_alloc");
    return r(align, size);
}
void *memalign(size_t align, size_t size) {
    if (align >= BIG_ALIGN) return big_aligned(align, size);
    static void *(*r)(size_t,size_t);
    if (!r) r = dlsym(RTLD_NEXT, "memalign");
    return r(align, size);
}
int posix_memalign(void **out, size_t align, size_t size) {
    if (align >= BIG_ALIGN) {
        void *p = big_aligned(align, size);
        if (!p) return ENOMEM;
        *out = p; return 0;
    }
    static int (*r)(void**,size_t,size_t);
    if (!r) r = dlsym(RTLD_NEXT, "posix_memalign");
    return r(out, align, size);
}
void free(void *p) {
    void *base; size_t total, size;
    if (p && take(p, &base, &total, &size)) { munmap(base, total); return; }
    init(); real_free(p);
}
void *realloc(void *p, size_t n) {
    void *base; size_t total, size;
    if (p && take(p, &base, &total, &size)) {
        init();
        void *np = real_malloc(n);
        if (np) memcpy(np, p, size < n ? size : n);
        munmap(base, total);
        return np;
    }
    init(); return real_realloc(p, n);
}
