#!/bin/sh
set -eu

caption=${1:?A report caption is required.}
shift

: "${TELEGRAM_BOT_TOKEN:?TELEGRAM_BOT_TOKEN is required.}"
: "${TELEGRAM_CHAT_ID:?TELEGRAM_CHAT_ID is required.}"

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

sent_count=0
for report_path in "$@"; do
  [ -s "$report_path" ] || continue

  sent_count=$((sent_count + 1))
  request_config="$telegram_config_dir/request-$sent_count.conf"
  report_name=${report_path##*/}

  {
    printf 'url = "https://api.telegram.org/bot%s/sendDocument"\n' "$TELEGRAM_BOT_TOKEN"
    printf 'silent\n'
    printf 'show-error\n'
    printf 'fail\n'
    printf 'form = "chat_id=%s"\n' "$TELEGRAM_CHAT_ID"
    printf 'form = "document=@%s"\n' "$report_path"
    printf 'form = "caption=%s — %s"\n' "$caption" "$report_name"
    printf 'output = "/dev/null"\n'
  } > "$request_config"
  chmod 600 "$request_config"

  curl --config "$request_config"
done

if [ "$sent_count" -eq 0 ]; then
  echo 'No non-empty report files were available for Telegram delivery.' >&2
  exit 1
fi
