import json
import logging
import os
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]


class JsonFormatter(logging.Formatter):
    def format(self, record):
        output={'date':datetime.now(timezone.utc).isoformat(),'level':record.levelname,'message':record.getMessage()}
        if record.exc_info:
            output['error']=self.formatException(record.exc_info)
        return json.dumps(output,ensure_ascii=False)


def configure_logging():
    handler=logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    logger=logging.getLogger('entradasya')
    logger.handlers=[handler]; logger.setLevel(logging.INFO); logger.propagate=False
    return logger


@dataclass(frozen=True)
class Settings:
    database_url: str
    jwt_secret: str
    service_key: str
    jwt_issuer: str
    jwt_audience: str
    tickets_dir: Path

    @classmethod
    def load(cls):
        load_dotenv(ROOT/'.env')
        required=['DATABASE_URL','JWT_SECRET','SERVICE_KEY']
        if any(not os.getenv(key) for key in required):
            raise RuntimeError('Configuración incompleta: DATABASE_URL, JWT_SECRET y SERVICE_KEY son obligatorios.')
        documents=Path(os.getenv('TICKETS_DIR','storage')).expanduser()
        if not documents.is_absolute():
            documents=ROOT/documents
        return cls(os.environ['DATABASE_URL'],os.environ['JWT_SECRET'],os.environ['SERVICE_KEY'],
                   os.getenv('JWT_ISSUER','entradasya'),os.getenv('JWT_AUDIENCE','entradasya'),
                   documents.resolve())
