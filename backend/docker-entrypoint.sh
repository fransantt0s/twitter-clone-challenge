#!/bin/sh
# Container start-up: bring the schema up to date, seed demo data once, serve.
set -e

python manage.py migrate --noinput
python manage.py seed   # no-op (exit 0) when the demo data already exists

exec python manage.py runserver 0.0.0.0:8000
