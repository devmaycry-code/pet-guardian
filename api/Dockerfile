FROM php:8.3-fpm-alpine AS base

RUN apk add --no-cache bash git icu-dev libjpeg-turbo-dev libpng-dev libwebp-dev libzip-dev postgresql-dev unzip \
    && apk add --no-cache --virtual .build-deps $PHPIZE_DEPS \
    && docker-php-ext-configure gd --with-jpeg --with-webp \
    && docker-php-ext-install gd intl pcntl pdo pdo_pgsql zip \
    && pecl install redis \
    && docker-php-ext-enable redis \
    && apk del .build-deps

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

COPY docker/php/uploads.ini /usr/local/etc/php/conf.d/uploads.ini

WORKDIR /var/www/html

CMD ["php-fpm"]

# Published by deploy/: the code goes inside, without development tools or settings.
FROM base AS production

COPY docker/php/production.ini /usr/local/etc/php/conf.d/production.ini
COPY composer.json composer.lock ./
RUN mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && composer install --no-dev --no-interaction --no-progress --no-scripts --no-autoloader --prefer-dist \
    && rm -rf /root/.composer

COPY . .
RUN composer dump-autoload --no-dev --optimize \
    && chmod +x docker/php/entrypoint.sh \
    && mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs \
    && chown -R www-data:www-data storage bootstrap/cache

USER www-data

ENTRYPOINT ["docker/php/entrypoint.sh"]
CMD ["php-fpm"]

# Last stage: the one used on the development machine, with the code mounted.
FROM base AS local
