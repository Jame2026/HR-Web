#!/bin/sh
set -eu

: "${TELEGRAM_BOT_TOKEN:?TELEGRAM_BOT_TOKEN is required.}"
: "${TELEGRAM_CHAT_ID:?TELEGRAM_CHAT_ID is required.}"
: "${TELEGRAM_MESSAGE:?TELEGRAM_MESSAGE is required.}"

case "$TELEGRAM_BOT_TOKEN" in
  *[!A-Za-z0-9:_-]*)
    echo 'TELEGRAM_BOT_TOKEN contains unsupported characters.' >&2
    exit 1
    ;;
esac

case "$TELEGRAM_CHAT_ID" in
  -*) numeric_chat_id=${TELEGRAM_CHAT_ID#-} ;;
  *) numeric_chat_id=$TELEGRAM_CHAT_ID ;;
esac
case "$numeric_chat_id" in
  '' | *[!0-9]*)
    echo 'TELEGRAM_CHAT_ID must be a numeric user or group chat ID.' >&2
    exit 1
    ;;
esac

telegram_config_dir=$(mktemp -d)
trap 'rm -rf "$telegram_config_dir"' EXIT
message_file="$telegram_config_dir/message.txt"
request_config="$telegram_config_dir/request.conf"
printf '%s\n' "$TELEGRAM_MESSAGE" > "$message_file"

{
  printf 'url = "https://api.telegram.org/bot%s/sendMessage"\n' "$TELEGRAM_BOT_TOKEN"
  printf 'silent\n'
  printf 'show-error\n'
  printf 'fail\n'
  printf 'data-urlencode = "chat_id=%s"\n' "$TELEGRAM_CHAT_ID"
  printf 'data-urlencode = "text@%s"\n' "$message_file"
  printf 'output = "/dev/null"\n'
} > "$request_config"
chmod 600 "$request_config"

curl --config "$request_config"
