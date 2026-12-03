import http from 'k6/http';
import { check, sleep } from 'k6';

// TODO ZMIENIC TO POTEM
http.setResponseCallback(http.expectedStatuses(200, 404));

export const options = {
  stages: [
    { duration: '10s', target: 20 },
    { duration: '20s', target: 50 },
    { duration: '10s', target: 100 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<250'],
    http_req_failed: ['rate<0.01'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
  const decksRes = http.get(`${BASE_URL}/decks`);
  check(decksRes, {
    'GET /decks status 200': (r) => r.status === 200,
    'GET /decks czas < 200ms': (r) => r.timings.duration < 200,
  });

  sleep(0.5);

  const arenaRes = http.get(`${BASE_URL}/arena/999999`);
  check(arenaRes, {
    'GET /arena/:pin poprawnie zwraca 404': (r) => r.status === 404,
  });

  sleep(0.5);
}