  import http from 'k6/http';
  import { sleep } from 'k6';
  import { check } from 'k6';

  export let options = {
    vus: 200,            // кількість одночасних віртуальних користувачів
    duration: '30s',    // тривалість тесту
  };

  export default function () {
    const url = 'http://localhost:3000/submit-order';

    const payload = JSON.stringify({
      name: 'Тестовий Клієнт',
      number: '+380123456789',
      email: 'test@example.com',
      adress: 'вул. Незалежності, 1',
      pick: '2',
      cartData: JSON.stringify([
        {
          productName: 'Букет Троянд',
          quantity: 2,
          price: 250
        },
        {
          productName: 'Композиція Весна',
          quantity: 1,
          price: 480
        }
      ])
    });

    const params = {
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const res = http.post(url, payload, params);

    check(res, {
      'статус відповіді 200 або редірект': (r) => r.status === 200 || r.status === 302,
    });

    sleep(1);
  }
