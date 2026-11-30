FROM nginx:1.27-alpine
# The official image renders /etc/nginx/templates/*.template with envsubst at start-up.
COPY default.conf.template /etc/nginx/templates/default.conf.template
# *.envsh files are sourced by the entrypoint before the templates are rendered.
COPY 15-resolver.envsh /docker-entrypoint.d/15-resolver.envsh
RUN chmod +x /docker-entrypoint.d/15-resolver.envsh
ENV AUTH_UPSTREAM=http://auth-service:4001 \
    USER_UPSTREAM=http://user-service:4002 \
    COMPLAINT_UPSTREAM=http://complaint-service:4003 \
    NOTIFICATION_UPSTREAM=http://notification-service:4004 \
    ADMIN_UPSTREAM=http://admin-service:4005 \
    CITIZEN_UPSTREAM=http://citizen-service:4006 \
    DOCUMENT_UPSTREAM=http://document-service:4007 \
    FRONTEND_UPSTREAM=http://frontend:80
EXPOSE 8080
