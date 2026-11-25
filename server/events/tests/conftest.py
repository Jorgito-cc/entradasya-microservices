from uuid import uuid4
import psycopg
from psycopg import sql
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool
import pytest
from app.infrastructure.config import Settings


@pytest.fixture
def isolated_pool():
    settings=Settings.load()
    schema='test_'+uuid4().hex
    with psycopg.connect(settings.database_url,autocommit=True) as conn:
        conn.execute(sql.SQL('CREATE SCHEMA {}').format(sql.Identifier(schema)))
    pool=ConnectionPool(settings.database_url,min_size=1,max_size=6,open=True,
        kwargs={'row_factory':dict_row,'options':f'-c search_path={schema} -c statement_timeout=10000 -c lock_timeout=5000'})
    pool.wait()
    try:
        yield pool
    finally:
        pool.close()
        with psycopg.connect(settings.database_url,autocommit=True) as conn:
            conn.execute(sql.SQL('DROP SCHEMA {} CASCADE').format(sql.Identifier(schema)))
