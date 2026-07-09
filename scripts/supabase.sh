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

# Load configuration from .env
if [ -f .env ]; then
    SUPABASE_ACCESS_TOKEN=$(grep -E "^SUPABASE_ACCESS_TOKEN=" .env | cut -d'=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
    SUPABASE_DB_PASSWORD=$(grep -E "^SUPABASE_DB_PASSWORD=" .env | cut -d'=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
    NEXT_PUBLIC_SUPABASE_URL=$(grep -E "^NEXT_PUBLIC_SUPABASE_URL=" .env | cut -d'=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
    PROJECT_REF=$(echo "$NEXT_PUBLIC_SUPABASE_URL" | sed -E 's|https://([^.]+)\.supabase\..*|\1|' | tr -d '\r\n[:space:]')
fi

# Function: Ensure project is linked
ensure_linked() {
    # Re-extract PROJECT_REF if not defined
    if [ -z "$PROJECT_REF" ]; then
        if [ -f .env ]; then
            NEXT_PUBLIC_SUPABASE_URL=$(grep -E "^NEXT_PUBLIC_SUPABASE_URL=" .env | cut -d'=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
            PROJECT_REF=$(echo "$NEXT_PUBLIC_SUPABASE_URL" | sed -E 's|https://([^.]+)\.supabase\..*|\1|' | tr -d '\r\n[:space:]')
        fi
    fi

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

# Function: Clean up Docker resources
prune_docker_cache() {
    echo -e "${COLOR_INFO}Cleaning up unused Docker resources forcefully to save disk space...${COLOR_RESET}"
    docker system prune -a --volumes -f || true
}

# Function: Run data pull
pull_seed() {
    local skip_setup=false
    if [ "$1" = "--skip-setup" ]; then
        skip_setup=true
    fi

    if [ "$skip_setup" = false ]; then
        # Ensure containers are running
        echo -e "${COLOR_INFO}Ensuring local Supabase container stack is running...${COLOR_RESET}"
        bunx supabase start

        # Ensure linked to remote
        ensure_linked
    fi

    # Construct production connection string dynamically
    if [ -z "$SUPABASE_DB_PASSWORD" ] || [ -z "$PROJECT_REF" ]; then
        echo -e "${COLOR_ERROR}Error: Missing database credentials or project reference in .env file.${COLOR_RESET}"
        exit 1
    fi

    # Use IPv4 pooler connection string if available, fallback to direct domain
    if [ -f supabase/.temp/pooler-url ]; then
        POOLER_BASE=$(cat supabase/.temp/pooler-url | tr -d '\r\n[:space:]')
        PROD_DB_URL=$(echo "$POOLER_BASE" | sed "s|@|:${SUPABASE_DB_PASSWORD}@|")
        echo -e "${COLOR_INFO}Using dual-stack/IPv4 Pooler for remote connection...${COLOR_RESET}"
    else
        PROD_DB_URL="postgresql://postgres:${SUPABASE_DB_PASSWORD}@db.${PROJECT_REF}.supabase.co:5432/postgres"
        echo -e "${COLOR_INFO}Using direct domain for remote connection (IPv6)...${COLOR_RESET}"
    fi

    echo -e "${COLOR_INFO}Dumping data-only records from remote schemas (public, auth)...${COLOR_RESET}"
    SUPABASE_ACCESS_TOKEN="$SUPABASE_ACCESS_TOKEN" bunx supabase db dump --db-url "$PROD_DB_URL" --data-only --schema public --schema auth -f supabase/seed.sql.tmp

    echo -e "${COLOR_SUCCESS}Remote data successfully exported to supabase/seed.sql.tmp${COLOR_RESET}"

    # Prepend clean-up headers to seed.sql to bypass duplicate key violations with pre-seeded migration records
    echo -e "${COLOR_INFO}Prepending database clean-up headers to seed.sql...${COLOR_RESET}"
    cat <<EOF > supabase/seed.sql
-- Clean up tables before seeding to prevent duplicate key violations with migration data
SET session_replication_role = 'replica';

TRUNCATE TABLE
  public.brands,
  public.categories,
  public.profiles,
  public.products,
  public.listings,
  public.product_categories,
  auth.users,
  auth.identities
CASCADE;

SET session_replication_role = 'origin';

EOF

    cat supabase/seed.sql.tmp >> supabase/seed.sql
    rm -f supabase/seed.sql.tmp
    echo -e "${COLOR_SUCCESS}seed.sql compiled successfully with clean-up triggers!${COLOR_RESET}"

    # Reset local database stack to apply seed
    echo -e "${COLOR_INFO}Resetting local database stack to apply migrations and seed...${COLOR_RESET}"
    bunx supabase db reset

    echo -e "${COLOR_SUCCESS}Replication completed! Your local sandbox is in perfect alignment.${COLOR_RESET}"
    prune_docker_cache
}

# Function: Start local stack & update environment
start_stack() {
    local pull_flag=false
    if [ "$1" = "--pull" ] || [ "$1" = "-p" ]; then
        pull_flag=true
    fi

    echo -e "${COLOR_INFO}Starting local Supabase container stack...${COLOR_RESET}"
    bunx supabase start

    if [ "$pull_flag" = true ]; then
        ensure_linked
        pull_seed "--skip-setup"
    fi

    echo -e "${COLOR_INFO}Extracting container credentials and updating .env.development...${COLOR_RESET}"
    
    # Extract status variables
    STATUS_ENV=$(bunx supabase status -o env)
    
    API_URL=$(echo "$STATUS_ENV" | grep -E "^API_URL=" | cut -d'=' -f2- | tr -d '"')
    PUBLISHABLE_KEY=$(echo "$STATUS_ENV" | grep -E "^PUBLISHABLE_KEY=" | cut -d'=' -f2- | tr -d '"')
    SECRET_KEY=$(echo "$STATUS_ENV" | grep -E "^SECRET_KEY=" | cut -d'=' -f2- | tr -d '"')

    # Fallback to ANON_KEY / SERVICE_ROLE_KEY if new keys are not defined
    if [ -z "$PUBLISHABLE_KEY" ]; then
        PUBLISHABLE_KEY=$(echo "$STATUS_ENV" | grep -E "^ANON_KEY=" | cut -d'=' -f2- | tr -d '"')
    fi
    if [ -z "$SECRET_KEY" ]; then
        SECRET_KEY=$(echo "$STATUS_ENV" | grep -E "^SERVICE_ROLE_KEY=" | cut -d'=' -f2- | tr -d '"')
    fi

    # Write dynamically generated .env.development file
    cat <<EOF > .env.development
# .env.development - Dynamically generated local development configuration
NEXT_PUBLIC_SUPABASE_URL="${API_URL}"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="${PUBLISHABLE_KEY}"
SUPABASE_SECRET_KEY="${SECRET_KEY}"
EOF

    echo -e "${COLOR_SUCCESS}.env.development has been successfully updated with active container credentials!${COLOR_RESET}"
    prune_docker_cache
}

# Function: Check local Supabase stack status and update .env.development accordingly
dev_check() {
    if bunx supabase status >/dev/null 2>&1; then
        STATUS_ENV=$(bunx supabase status -o env)
        API_URL=$(echo "$STATUS_ENV" | grep -E "^API_URL=" | cut -d'=' -f2- | tr -d '"')
        PUBLISHABLE_KEY=$(echo "$STATUS_ENV" | grep -E "^PUBLISHABLE_KEY=" | cut -d'=' -f2- | tr -d '"')
        SECRET_KEY=$(echo "$STATUS_ENV" | grep -E "^SECRET_KEY=" | cut -d'=' -f2- | tr -d '"')
        if [ -z "$PUBLISHABLE_KEY" ]; then
            PUBLISHABLE_KEY=$(echo "$STATUS_ENV" | grep -E "^ANON_KEY=" | cut -d'=' -f2- | tr -d '"')
        fi
        if [ -z "$SECRET_KEY" ]; then
            SECRET_KEY=$(echo "$STATUS_ENV" | grep -E "^SERVICE_ROLE_KEY=" | cut -d'=' -f2- | tr -d '"')
        fi
        cat <<EOF > .env.development
# .env.development - dynamically generated local development configuration
NEXT_PUBLIC_SUPABASE_URL="${API_URL}"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="${PUBLISHABLE_KEY}"
SUPABASE_SECRET_KEY="${SECRET_KEY}"
EOF
        echo -e "${COLOR_SUCCESS}local supabase active. .env.development updated.${COLOR_RESET}"
    else
        cat <<EOF > .env.development
# .env.development - local supabase inactive. entirely omitting keys to trigger native fallback to .env
EOF
        echo -e "${COLOR_WARN}local supabase inactive. .env.development cleared for remote fallback.${COLOR_RESET}"
    fi
}

# Function: Generate database types and Zod schemas
generate_types() {
    local use_linked=false
    if [ "$1" = "--linked" ] || [ "$1" = "-l" ]; then
        use_linked=true
    fi

    echo -e "${COLOR_INFO}Generating database TypeScript definitions...${COLOR_RESET}"
    if [ "$use_linked" = true ]; then
        ensure_linked
        echo -e "${COLOR_INFO}Fetching types from remote linked project (${PROJECT_REF})...${COLOR_RESET}"
        SUPABASE_ACCESS_TOKEN="$SUPABASE_ACCESS_TOKEN" bunx supabase gen types typescript --project-id "$PROJECT_REF" --schema public > types/supabase.ts.tmp
    else
        echo -e "${COLOR_INFO}Fetching types from local database container stack...${COLOR_RESET}"
        bunx supabase gen types typescript --db-url "postgresql://postgres:postgres@localhost:54322/postgres" --schema public > types/supabase.ts.tmp
    fi

    {
        printf "/* eslint-disable */\n// @ts-nocheck\n// do not edit manually, this file is autogenerated\n"
        cat types/supabase.ts.tmp
    } > types/supabase.ts
    rm -f types/supabase.ts.tmp
    echo -e "${COLOR_SUCCESS}supabase.ts successfully generated!${COLOR_RESET}"

    # Compiling Zod schemas via polyfilled supazod (working around typescript@7 exports/hoisting issue)
    bun -e "
const path = require('path');
const tsToZodDir = path.dirname(require.resolve('ts-to-zod/package.json'));
const tsCompilerPath = path.join(tsToZodDir, 'node_modules/typescript/lib/typescript.js');
const tsCompiler = require(tsCompilerPath);
tsCompiler.SyntaxKind.JSDocComment = 320;
const tsDir = path.dirname(require.resolve('typescript/package.json'));
const tsVersionPath = path.join(tsDir, 'lib/version.cjs');
const mockModule = { id: tsVersionPath, filename: tsVersionPath, loaded: true, exports: tsCompiler };
require.cache[tsVersionPath] = mockModule;
require.cache['typescript'] = mockModule;
process.argv = [process.argv[0], 'supazod', '-i', 'types/supabase.ts', '-o', 'types/supazod.ts.tmp', '-I'];
require(require.resolve('supazod/dist/cli.js'));
"

    NUMERIC_COLS="checkout_price|retail_price|msrp|sale_price|landed_cost|shipping_cost|subtotal|total_due|discount_value|unit_price|total_price|gross_margin_pct|min_checkout_price|max_checkout_price|total_capital_invested|min_price|max_price|p_price_min|p_price_max"
    INTEGER_COLS="battery_health|inventory_level|quantity|sort_order|order_quantity|total_stock|total_physical_stock|p_limit|p_offset|total_offers|total_variants"

    sed -i -E "s/^([[:space:]]+)(${NUMERIC_COLS}): z\.number\(\)/\1\2: postgrestNumeric/g" types/supazod.ts.tmp || true
    sed -i -E "s/^([[:space:]]+)(${INTEGER_COLS}): z\.number\(\)/\1\2: postgrestInteger/g" types/supazod.ts.tmp || true

    # Fix nullable fields in publicGetFilteredOffersReturnsSchema
    sed -i -E "s/msrp: postgrestNumeric,/msrp: postgrestNumeric.nullable(),/g" types/supazod.ts.tmp || true
    sed -i -E "s/sale_price: postgrestNumeric,/sale_price: postgrestNumeric.nullable(),/g" types/supazod.ts.tmp || true

    {
        printf "/* eslint-disable */\n// @ts-nocheck\n// do not edit manually, this file is autogenerated\n"
        printf "import { z } from \"zod\";\n\n// ============================================================================\n// REUSABLE POSTGREST PREPROCESSORS\n// ============================================================================\n\nexport const postgrestNumeric = z.preprocess(\n  (val) => {\n    if (typeof val === 'string') {\n      if (val.trim() === '') return val;\n      const parsed = Number(val);\n      return isNaN(parsed) ? val : parsed;\n    }\n    return val;\n  },\n  z.number()\n);\n\nexport const postgrestInteger = z.preprocess(\n  (val) => {\n    if (typeof val === 'string') {\n      if (val.trim() === '') return val;\n      const parsed = Number(val);\n      return Number.isSafeInteger(parsed) ? parsed : val;\n    }\n    return val;\n  },\n  z.number().int()\n);\n\n"
        grep -v 'import { z } from "zod";' types/supazod.ts.tmp
    } > types/supazod.ts
    rm -f types/supazod.ts.tmp
    echo -e "${COLOR_SUCCESS}supazod.ts compiled successfully!${COLOR_RESET}"
}

# Main Command Router
CMD=${1:-"start"}

case "$CMD" in
    "start")
        start_stack "$2"
        ;;
    "pull")
        pull_seed
        ;;
    "link")
        ensure_linked
        ;;
    "types")
        generate_types "$2"
        ;;
    "dev-check")
        dev_check
        ;;
    *)
        echo -e "${COLOR_ERROR}Usage: $0 [start [--pull | -p] | pull | link | types [-l | --linked] | dev-check]${COLOR_RESET}"
        exit 1
        ;;
esac
