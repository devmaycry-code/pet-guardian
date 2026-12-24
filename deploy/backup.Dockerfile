FROM postgres:16-alpine

RUN apk add --no-cache rclone

COPY deploy/backup/ /usr/local/bin/
RUN chmod +x /usr/local/bin/backup /usr/local/bin/restore \
    && echo '15 3 * * * backup > /proc/1/fd/1 2>&1' | crontab -

ENTRYPOINT []
CMD ["crond", "-f"]
