#!/bin/sh
set -eu
if [ "${1:-}" = serve ]; then
    shift
fi
exec gunicorn --config gunicorn.conf.py serve:app "$@"
