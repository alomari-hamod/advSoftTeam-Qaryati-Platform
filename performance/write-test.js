import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
    vus: 5,
    duration: '30s',
    thresholds: {
        http_req_failed: ['rate<0.01'],
        checks: ['rate>0.99'],
    },
};

export function setup() {
    if (!__ENV.ACCESS_TOKEN) {
        throw new Error('Missing access token');
    }

    return { runId: Date.now() };
}

export default function (data) {
    const name = `WritePerf-${data.runId}-${__VU}-${__ITER}`;

    const payload = JSON.stringify({
        nameAr: name,
        nameEn: name,
        governorate: 'Nablus',
    });

    const params = {
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${__ENV.ACCESS_TOKEN}`,
        },
    };

    const res = http.post(
        'http://localhost:3000/api/v1/villages',
        payload,
        params
    );

    check(res, {
        'Village created': (r) => r.status === 201,
    });

    sleep(0.5);
}