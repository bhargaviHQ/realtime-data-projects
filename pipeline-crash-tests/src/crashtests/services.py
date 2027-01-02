import os

KAFKA = os.environ.get("CRASHTESTS_KAFKA", "127.0.0.1:19092")
POSTGRES = os.environ.get("CRASHTESTS_POSTGRES", "postgresql://crashtests@127.0.0.1:55432/postgres")

TABLES = """
create table if not exists payments (run text, payment int);
create table if not exists payments_by_key (run text, payment int, times int not null, primary key (run, payment));
create table if not exists positions (run text primary key, next_offset bigint not null);
"""
