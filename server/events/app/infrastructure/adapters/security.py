import hmac
from uuid import UUID
import jwt
from fastapi import Header
from app.domain.models import DomainError


class Security:
    def __init__(self,settings):
        self.settings=settings

    def internal(self,x_service_key: str | None = Header(default=None)):
        if not x_service_key or not hmac.compare_digest(x_service_key.encode(),self.settings.service_key.encode()):
            raise DomainError('Autenticación interna requerida.',401,'unauthorized')

    def optional_user(self,authorization: str | None = Header(default=None)):
        if authorization is None:
            return None
        if not authorization.startswith('Bearer '):
            raise DomainError('Sesión inválida. Volvé a iniciar sesión.',401,'unauthorized')
        try:
            payload=jwt.decode(authorization[7:],self.settings.jwt_secret,algorithms=['HS256'],
                               issuer=self.settings.jwt_issuer,audience=self.settings.jwt_audience,
                               options={'require':['sub','role','exp','iss','aud']})
            UUID(payload['sub'])
            if payload['role'] not in ('cliente','organizador','portero'):
                raise ValueError('role')
            return payload
        except (jwt.PyJWTError,ValueError,TypeError,KeyError):
            raise DomainError('Tu sesión venció o no es válida. Volvé a iniciar sesión.',401,'unauthorized') from None

    def require_role(self,role):
        def require(authorization: str | None = Header(default=None)):
            user=self.optional_user(authorization)
            if not user:
                raise DomainError('Iniciá sesión para continuar.',401,'unauthorized')
            if user['role'] != role:
                raise DomainError('Tu cuenta no tiene permiso para esta acción.',403,'forbidden')
            return user
        return require
