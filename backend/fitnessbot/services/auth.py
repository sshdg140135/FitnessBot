import secrets
from hashlib import pbkdf2_hmac, sha256

from fitnessbot.domain.training import Problem
from fitnessbot.repositories.training import TrainingRepository


def password_hash(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    key = pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 600000)
    return f"pbkdf2_sha256$600000${salt}${key.hex()}"


def digest(token: str) -> str:
    return sha256(token.encode()).hexdigest()


def authenticate(repo: TrainingRepository, username: str, password: str, lifetime: int) -> str:
    user = repo.account(username)
    actual = password_hash(password, user["password_hash"].split("$")[2] if user else None)
    if user:
        valid = secrets.compare_digest(actual, user["password_hash"])
        token = secrets.token_urlsafe(32)
        status = repo.login(user["id"], valid, digest(token), lifetime)
        if valid and status == 200:
            return token
        if status == 429:
            raise Problem(429, "尝试次数过多，请稍后再试")
    raise Problem(401, "账号或密码不正确")
