FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY validatietool/dashboard/requirements*.txt validatietool/dashboard/
RUN pip install --no-cache-dir -r validatietool/dashboard/requirements-fase6.txt

COPY validatietool validatietool
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh \
    && useradd --create-home --uid 1000 dashboard \
    && mkdir -p validatietool/data tmp \
    && chown -R dashboard:dashboard validatietool/data tmp

USER dashboard
EXPOSE 8780
ENTRYPOINT ["entrypoint.sh"]
