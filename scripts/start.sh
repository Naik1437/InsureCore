#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ ! -f .env ]; then
  umask 077
  webhook_secret=${PAYMENT_WEBHOOK_SECRET:-$(openssl rand -hex 32)}
  sed -e "s/replace_with_random_alphanumeric_secret/$(openssl rand -hex 32)/" \
      -e "s/replace_with_random_app_db_secret/$(openssl rand -hex 32)/" \
      -e "s/replace_with_random_migrator_db_secret/$(openssl rand -hex 32)/" \
      -e "s/replace_with_random_worker_db_secret/$(openssl rand -hex 32)/" \
      -e "s/replace_with_independent_random_secret_32_characters_minimum/$(openssl rand -hex 32)/" \
      -e "s/replace_with_another_random_secret_32_characters_minimum/$(openssl rand -hex 32)/" \
      -e "s/replace_with_random_alphanumeric_storage_secret/$(openssl rand -hex 32)/" \
      -e "s/replace_with_random_storage_access_key/$(openssl rand -hex 10)/" \
      -e "s/replace_with_independent_random_webhook_secret_32_chars_minimum/$webhook_secret/" .env.example > .env
fi
docker compose up --build --wait
