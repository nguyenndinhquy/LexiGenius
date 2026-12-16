import smtplib
from email.message import EmailMessage

from flask import current_app


def send_account_email(recipient: str, subject: str, body: str) -> None:
    smtp_host = current_app.config.get('SMTP_HOST', '')
    if not smtp_host:
        current_app.logger.info(
            'Email delivery skipped (SMTP_HOST not configured): to=%s subject=%s',
            recipient,
            subject,
        )
        return

    msg = EmailMessage()
    msg['Subject'] = subject
    msg['From'] = current_app.config.get('SMTP_FROM', 'noreply@lexigenius.local')
    msg['To'] = recipient
    msg.set_content(body)

    port = current_app.config.get('SMTP_PORT', 587)
    user = current_app.config.get('SMTP_USER', '')
    password = current_app.config.get('SMTP_PASSWORD', '')

    with smtplib.SMTP(smtp_host, port, timeout=10) as server:
        server.starttls()
        if user and password:
            server.login(user, password)
        server.send_message(msg)


def send_verification_email(recipient: str, token: str) -> None:
    frontend_url = current_app.config.get('FRONTEND_URL', 'http://localhost:5173')
    link = f'{frontend_url}/verify-email?token={token}'
    send_account_email(
        recipient,
        'Verify your LexiGenius email',
        f'Click the link below to verify your email address:\n\n{link}\n',
    )


def send_password_reset_email(recipient: str, token: str) -> None:
    frontend_url = current_app.config.get('FRONTEND_URL', 'http://localhost:5173')
    link = f'{frontend_url}/reset-password?token={token}'
    send_account_email(
        recipient,
        'Reset your LexiGenius password',
        f'Click the link below to reset your password (valid for 1 hour):\n\n{link}\n',
    )
