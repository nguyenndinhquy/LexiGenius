FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 5002

CMD ["sh", "-c", "flask --app wsgi:app db upgrade && gunicorn --worker-class gthread --workers 2 --threads 4 --bind 0.0.0.0:5002 --timeout 120 wsgi:app"]
