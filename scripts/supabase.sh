#!/usr/bin/env bash

# Stop execution on any error
set -eo pipefail

COLOR_RESET="\033[0m"
COLOR_INFO="\033[34m"
COLOR_SUCCESS="\033[32m"
COLOR_WARN="\033[33m"
COLOR_ERROR="\033[31m"

# Ensure we are at project root
cd "$(dirname "$0")/.."

# Load configuration from .env once at the root
if [ -f .env ]; then
    SUPABASE_ACCESS_TOKEN=$(grep -E "^SUPABASE_ACCESS_TOKEN=" .env | cut -d'=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
    SUPABASE_DB_PASSWORD=$(grep -E "^SUPABASE_DB_PASSWORD=" .env | cut -d'=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
    NEXT_PUBLIC_SUPABASE_URL=$(grep -E "^NEXT_PUBLIC_SUPABASE_URL=" .env | cut -d'=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
    PROJECT_REF=$(echo "$NEXT_PUBLIC_SUPABASE_URL" | sed -E 's|https://([^.]+)\.supabase\..*|\1|' | tr -d '\r\n[:space:]')
fi

# Helper: DRY environment file generation
update_dev_env() {
    if bunx supabase status >/dev/null 2>&1; then
        local STATUS_ENV=$(bunx supabase status -o env)
        local API_URL=$(echo "$STATUS_ENV" | grep -E "^API_URL=" | cut -d'=' -f2- | tr -d '"')
        local PUBLISHABLE_KEY=$(echo "$STATUS_ENV" | grep -E "^PUBLISHABLE_KEY=" | cut -d'=' -f2- | tr -d '"')
        PUBLISHABLE_KEY=${PUBLISHABLE_KEY:-$(echo "$STATUS_ENV" | grep -E "^ANON_KEY=" | cut -d'=' -f2- | tr -d '"')}
        local SECRET_KEY=$(echo "$STATUS_ENV" | grep -E "^SECRET_KEY=" | cut -d'=' -f2- | tr -d '"')
        SECRET_KEY=${SECRET_KEY:-$(echo "$STATUS_ENV" | grep -E "^SERVICE_ROLE_KEY=" | cut -d'=' -f2- | tr -d '"')}

        cat <<EOF > .env.development
# .env.development - Dynamically generated local development configuration
NEXT_PUBLIC_SUPABASE_URL="${API_URL}"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="${PUBLISHABLE_KEY}"
SUPABASE_SECRET_KEY="${SECRET_KEY}"
EOF
        echo -e "${COLOR_SUCCESS}.env.development updated with active container credentials.${COLOR_RESET}"
    else
        cat <<EOF > .env.development
# .env.development - local supabase inactive. entirely omitting keys to trigger native fallback to .env
EOF
        echo -e "${COLOR_WARN}local supabase inactive. .env.development cleared for remote fallback.${COLOR_RESET}"
    fi
}

ensure_linked() {
    if [ -z "$PROJECT_REF" ]; then
        echo -e "${COLOR_ERROR}Error: NEXT_PUBLIC_SUPABASE_URL not found in .env.${COLOR_RESET}"
        exit 1
    fi

    if [ ! -f supabase/.temp/project-ref ] || [ "$(cat supabase/.temp/project-ref | tr -d '\r\n[:space:]')" != "$PROJECT_REF" ]; then
        echo -e "${COLOR_INFO}Linking local project to remote project ref: ${PROJECT_REF}...${COLOR_RESET}"
        if [ -z "$SUPABASE_ACCESS_TOKEN" ] || [ -z "$SUPABASE_DB_PASSWORD" ]; then
            echo -e "${COLOR_ERROR}Error: Missing SUPABASE_ACCESS_TOKEN or SUPABASE_DB_PASSWORD in .env file.${COLOR_RESET}"
            exit 1
        fi
        SUPABASE_ACCESS_TOKEN="$SUPABASE_ACCESS_TOKEN" bunx supabase link --project-ref "$PROJECT_REF" --password "$SUPABASE_DB_PASSWORD"
        echo -e "${COLOR_SUCCESS}Project linked successfully!${COLOR_RESET}"
    else
        echo -e "${COLOR_SUCCESS}Project is already linked to project ref: ${PROJECT_REF}${COLOR_RESET}"
    fi
}

prune_docker_cache() {
    echo -e "${COLOR_INFO}Cleaning up unused Docker resources forcefully to save disk space...${COLOR_RESET}"
    docker system prune -a --volumes -f || true
}

pull_seed() {
    local skip_setup=false
    if [ "$1" = "--skip-setup" ]; then
        skip_setup=true
    fi

    if [ "$skip_setup" = false ]; then
        echo -e "${COLOR_INFO}Ensuring local Supabase container stack is running...${COLOR_RESET}"
        bunx supabase start
        ensure_linked
    fi

    if [ -z "$SUPABASE_DB_PASSWORD" ] || [ -z "$PROJECT_REF" ]; then
        echo -e "${COLOR_ERROR}Error: Missing database credentials or project reference in .env file.${COLOR_RESET}"
        exit 1
    fi

    if [ -f supabase/.temp/pooler-url ]; then
        POOLER_BASE=$(cat supabase/.temp/pooler-url | tr -d '\r\n[:space:]')
        PROD_DB_URL=$(echo "$POOLER_BASE" | sed "s|@|:${SUPABASE_DB_PASSWORD}@|")
        echo -e "${COLOR_INFO}Using dual-stack/IPv4 Pooler for remote connection...${COLOR_RESET}"
    else
        PROD_DB_URL="postgresql://postgres:${SUPABASE_DB_PASSWORD}@db.${PROJECT_REF}.supabase.co:5432/postgres"
        echo -e "${COLOR_INFO}Using direct domain for remote connection (IPv6)...${COLOR_RESET}"
    fi

    echo -e "${COLOR_INFO}Writing clean-up headers and exporting remote schema data directly to seed.sql...${COLOR_RESET}"
    
    # 1. Write headers directly to seed.sql (no temp files!)
    cat <<EOF > supabase/seed.sql
-- Clean up tables before seeding to prevent duplicate key violations with migration data
SET session_replication_role = 'replica';

TRUNCATE TABLE
  public.brands,
  public.categories,
  public.profiles,
  public.products,
  public.product_variants,
  public.offers,
  public.store_config,
  public.collections,
  public.discounts,
  public.attributes,
  public.color_dictionary,
  auth.users,
  auth.identities
CASCADE;

SET session_replication_role = 'origin';

EOF

    # 2. Append dumped data directly into seed.sql
    SUPABASE_ACCESS_TOKEN="$SUPABASE_ACCESS_TOKEN" bunx supabase db dump --db-url "$PROD_DB_URL" --data-only --schema public --schema auth >> supabase/seed.sql
    echo -e "${COLOR_SUCCESS}seed.sql compiled successfully with clean-up triggers!${COLOR_RESET}"

    echo -e "${COLOR_INFO}Resetting local database stack to apply migrations and seed...${COLOR_RESET}"
    bunx supabase db reset

    echo -e "${COLOR_SUCCESS}Replication completed! Your local sandbox is in perfect alignment.${COLOR_RESET}"
    prune_docker_cache
}

start_stack() {
    local pull_flag=false
    if [ "$1" = "--pull" ] || [ "$1" = "-p" ]; then
        pull_flag=true
    fi

    echo -e "${COLOR_INFO}Starting local Supabase container stack...${COLOR_RESET}"
    bunx supabase stop && bunx supabase start

    if [ "$pull_flag" = true ]; then
        ensure_linked
        pull_seed "--skip-setup"
    fi

    echo -e "${COLOR_INFO}Extracting container credentials...${COLOR_RESET}"
    update_dev_env
    prune_docker_cache
}

generate_types() {
    local use_linked=false
    if [ "$1" = "--linked" ] || [ "$1" = "-l" ]; then
        use_linked=true
    fi

    echo -e "${COLOR_INFO}Generating database TypeScript definitions...${COLOR_RESET}"
    local header="/* eslint-disable */\n// @ts-nocheck\n// auto-generated by supabase.sh -- manual edits will be overwritten\n"

    # Pipe CLI output directly under our header without temporary files
    if [ "$use_linked" = "true" ]; then
        ensure_linked
        echo -e "${COLOR_INFO}Fetching types from remote linked project (${PROJECT_REF})...${COLOR_RESET}"
        SUPABASE_ACCESS_TOKEN="$SUPABASE_ACCESS_TOKEN" bunx supabase gen types typescript --project-id "$PROJECT_REF" --schema public | (printf "$header" && cat) > types/supabase.ts
    else
        echo -e "${COLOR_INFO}Fetching types from local database container stack...${COLOR_RESET}"
        bunx supabase gen types typescript --db-url "postgresql://postgres:postgres@localhost:54322/postgres" --schema public | (printf "$header" && cat) > types/supabase.ts
    fi
    echo -e "${COLOR_SUCCESS}supabase.ts generated${COLOR_RESET}"

    mkdir -p src/schemas

    echo -e "${COLOR_INFO}Generating Zod schemas and coercing money fields using native Bun...${COLOR_RESET}"
    
    # Single Bun process: handles TS syntax shim, executes CLI, transforms string, and writes file
    bun -e "
    import { dirname, join } from 'node:path';

    // 1. Setup Supazod + TS v7 syntax compatibility shim
    const tsToZodDir = dirname(require.resolve('ts-to-zod/package.json'));
    const tsCompiler = require(join(tsToZodDir, 'node_modules/typescript/lib/typescript.js'));
    tsCompiler.SyntaxKind.JSDocComment = 320;
    const tsDir = dirname(require.resolve('typescript/package.json'));
    const tsVersionPath = join(tsDir, 'lib/version.cjs');
    require.cache[tsVersionPath] = { id: tsVersionPath, filename: tsVersionPath, loaded: true, exports: tsCompiler };
    require.cache['typescript'] = require.cache[tsVersionPath];

    // 2. Generate Zod schemas in-process. Call the library API directly
    const { default: supabaseToZod, supabaseToZodOptionsSchema } = require(require.resolve('supazod'));
    const genOpts = supabaseToZodOptionsSchema.parse({
      input: 'types/supabase.ts',
      output: 'src/schemas/supazod.ts',
      schema: [],
      inlineTypes: true,
    });
    await supabaseToZod(genOpts);

    // 3. Post-process using native Bun APIs: coerce money fields and prepend clean header
    let src = await Bun.file('src/schemas/supazod.ts').text();
    let coercedCount = 0;
    const moneyRe = /^(\s+)(?!\w*id\w*)(\w*(?:price|amount)\w*)\s*:\s*z\.(string|number)\(\)(.*)$/gim;
    
    src = src.replace(moneyRe, (_, sp, field, _t, rest) => {
      coercedCount++;
      return \`\${sp}\${field}: z.coerce.number().nonnegative()\${rest}\`;
    });

    // Strip original zod import so we can place it cleanly under our header
    src = src.replace('import { z } from \"zod\";\n', '');
    const header = '/* eslint-disable */\n// @ts-nocheck\n// auto-generated by supabase.sh -- manual edits will be overwritten\nimport { z } from \"zod\";\n// Re-exported so app code imports z from @schemas/supazod (Three-Layer Import Map), never zod directly.\nexport { z };\n\n';
    
    await Bun.write('src/schemas/supazod.ts', header + src);
    console.log(\`Coerced \${coercedCount} money field(s)\`);
    "
    echo -e "${COLOR_SUCCESS}supazod.ts compiled successfully!${COLOR_RESET}"
}

CMD=${1:-"start"}

case "$CMD" in
    "start")
        start_stack "$2"
        ;;
    "pull")
        pull_seed "$2"
        ;;
    "link")
        ensure_linked
        ;;
    "types")
        generate_types "$2"
        ;;
    "dev-check")
        update_dev_env
        ;;
    *)
        echo -e "${COLOR_ERROR}Usage: $0 [start [--pull | -p] | pull | link | types [-l | --linked] | dev-check]${COLOR_RESET}"
        exit 1
        ;;
esac
