#!/bin/sh
# Throwaway Postgres + production build, runs the API test against it, then cleans up.
exec > ~/gv-pgtest.log 2>&1
docker rm -f gv-pg >/dev/null 2>&1
docker run -d --name gv-pg -e POSTGRES_PASSWORD=pw -p 5434:5432 postgres:16-alpine
for i in $(seq 1 60); do docker exec gv-pg pg_isready -U postgres >/dev/null 2>&1 && break; sleep 1; done
sleep 2
cd ~/coder-raffle && npx vite build >/dev/null 2>&1
DATABASE_URL=postgres://postgres:pw@localhost:5434/postgres ADMIN_PASSWORD=test-password-123 PORT=3004 NODE_ENV=production node dev-server.js > ~/gv-pg-server.log 2>&1 &
SRV=$!
sleep 3
BASE=http://localhost:3004 ADMIN_PASSWORD=test-password-123 timeout 60 node scripts/api-test.js
echo "--- deep link status:"
curl -s -o /dev/null -w "%{http_code}\n" localhost:3004/g/ABC123
kill $SRV
docker rm -f gv-pg >/dev/null 2>&1
echo DONE
