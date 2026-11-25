from contextlib import asynccontextmanager
from time import perf_counter
import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool, PoolTimeout
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from app.domain.models import DomainError
from app.application.service import TicketService
from app.infrastructure.config import Settings,configure_logging
from app.infrastructure.adapters.postgres import PostgresTicketRepository
from app.infrastructure.adapters.security import Security
from app.infrastructure.adapters.pdf import PdfTicketDocument
from app.infrastructure.adapters.api import create_router


def create_app(settings=None,connection_pool=None):
    settings=settings or Settings.load()
    logger=configure_logging()
    pool=connection_pool or ConnectionPool(settings.database_url,min_size=1,max_size=6,timeout=6,open=False,
                        kwargs={'row_factory':dict_row,'connect_timeout':5,
                                'options':'-c statement_timeout=10000 -c lock_timeout=5000'})
    repository=PostgresTicketRepository(pool)
    @asynccontextmanager
    async def lifespan(app):
        pool.open(wait=True,timeout=10)
        try:
            repository.initialize()
            logger.info('tickets iniciado: base de datos y migraciones listas')
            yield
        finally:
            pool.close()
    app=FastAPI(title='EntradasYa · Tickets',version='1.0.0',lifespan=lifespan)
    app.state.pool=pool
    app.include_router(create_router(TicketService(repository,PdfTicketDocument(settings.tickets_dir)),Security(settings)))

    @app.exception_handler(DomainError)
    async def domain_error(request,exc):
        return JSONResponse(status_code=exc.status,content={'message':exc.message,'code':exc.code})
    @app.exception_handler(RequestValidationError)
    async def validation_error(request,exc):
        return JSONResponse(status_code=422,content={'message':'Revisá los datos enviados.','code':'validation_error',
                            'fields':[{'field':'.'.join(str(x) for x in e['loc'][1:]),'message':e['msg']} for e in exc.errors()]})
    @app.exception_handler(psycopg.Error)
    @app.exception_handler(PoolTimeout)
    async def database_error(request,exc):
        logger.error('tickets: operación de base de datos fallida (%s)',type(exc).__name__)
        return JSONResponse(status_code=503,content={'message':'El servicio está temporalmente ocupado. Intentá nuevamente.','code':'database_unavailable'})
    @app.exception_handler(Exception)
    async def unexpected_error(request,exc):
        logger.exception('tickets: error inesperado')
        return JSONResponse(status_code=500,content={'message':'No pudimos completar la operación.','code':'internal_error'})
    @app.middleware('http')
    async def log_request(request: Request,call_next):
        start=perf_counter()
        response=await call_next(request)
        logger.info('%s %s %s %.1fms',request.method,request.url.path,response.status_code,(perf_counter()-start)*1000)
        return response
    @app.get('/health')
    def health():
        with pool.connection() as conn:
            conn.execute('SELECT 1')
        return {'status':'ok','service':'tickets','database':'ok'}
    return app


app=create_app()
