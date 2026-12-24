#!/bin/sh
set -e

# The settings only exist when the container starts, not when the image is built.
php artisan config:cache -q
php artisan route:cache -q
php artisan view:cache -q

exec "$@"
