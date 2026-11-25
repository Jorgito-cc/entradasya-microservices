import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type EventFixture = {id: string; title: string; sectors: {id: string; available: number}[]};
type OrderFixture = {id: string; tickets: {id: string; code: string}[]};
const run = Date.now().toString(36);
const email = `ui-${run}@entradasya.test`;
const password = 'Interfaz123!';
const qa = resolve('../.local/qa');
mkdirSync(qa, {recursive: true});
let organizerToken: string;
let event: EventFixture;
let order: OrderFixture;
let uiPurchased = false;
const createdEvents: string[] = [];

async function login(page: Page, account: string, secret: string) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(account);
  await page.getByLabel(/^Contraseña/).fill(secret);
  await page.getByRole('button', {name: 'Ingresar', exact: true}).click();
  await expect(page).not.toHaveURL(/\/login$/);
}
async function noHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
}
async function screenshot(page: Page, name: string) {
  await page.screenshot({path: resolve(qa, name), fullPage: true});
}

test.describe('EntradasYa · navegador con servicios reales', () => {
  test.beforeAll(async ({request}) => {
    const auth = await request.post('/api/auth/login', {data: {email:'organizador@entradasya.test', password:'Organizador123!'}});
    expect(auth.status()).toBe(200);
    organizerToken = (await auth.json()).token;
    const created = await request.post('/api/events', {headers:{Authorization:`Bearer ${organizerToken}`}, data:{
      title:`Encuentro de interfaz ${run}`, description:'Evento propio para verificar la interfaz de compra y control de entradas de extremo a extremo.',
      date:'2027-10-10T23:00:00Z', venue:'Sala UI', city:'La Paz', category:'Charlas', imageUrl:'/images/charla.jpg', status:'publicado',
      sectors:[{name:'General',price:45,capacity:20},{name:'VIP',price:90,capacity:5}],
    }});
    expect(created.status()).toBe(201);
    event = await created.json();
    createdEvents.push(event.id);
    const client=await request.post('/api/auth/register',{data:{name:'Cliente navegador',email,password}});
    expect(client.status()).toBe(201);
    const token=(await client.json()).token;
    const paid=await request.post('/api/orders',{headers:{Authorization:`Bearer ${token}`,'Idempotency-Key':crypto.randomUUID()},data:{eventId:event.id,sectorId:event.sectors[0].id,quantity:2,cardLast4:'4242'}});
    expect(paid.status()).toBe(201);
    order=await paid.json();
  });
  test.afterAll(async ({request}) => {
    for(const id of createdEvents) await request.patch(`/api/events/${id}/status`, {headers:{Authorization:`Bearer ${organizerToken}`},data:{status:'cancelado'}});
  });

  test('cartelera, búsqueda, filtros y tamaños de pantalla', async ({page}) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for(const width of [390, 768, 1440]) {
      await page.setViewportSize({width, height:900});
      await page.goto('/');
      await expect(page.getByRole('heading', {name:/Hay planes/})).toBeVisible();
      await expect(page.getByRole('heading', {name: 'Noche Andina', exact: true}).last()).toBeAttached();
      for(let y=0;y<await page.evaluate(()=>document.body.scrollHeight);y+=650) {await page.evaluate(v=>scrollTo(0,v),y);await page.waitForTimeout(120);}
      await page.evaluate(()=>scrollTo(0,0));
      await noHorizontalOverflow(page);
      await screenshot(page,`catalogo-${width}.png`);
    }
    await page.getByRole('button',{name:'Charlas',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Clásico de altura',exact:true})).toHaveCount(0);
    const search=page.getByPlaceholder('Artista, evento o lo que te guste…');
    await search.fill('inexistente-'+run);
    await expect(page.getByRole('heading',{name:'Ese plan todavía no aparece',exact:true})).toBeVisible();
    await search.fill('');
    await page.getByRole('button',{name:'Todos',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Clásico de altura',exact:true})).toBeAttached();
    expect(errors).toEqual([]);
  });

  test('registro, compra, QR ampliado y descarga PDF', async ({page}) => {
    await page.goto('/registro');
    await page.getByLabel('Nombre completo').fill('Jorge prueba de interfaz');
    await page.getByLabel('Correo electrónico').fill('registro-'+email);
    await page.getByLabel(/^Contraseña/).fill(password);
    await page.getByRole('button',{name:'Crear cuenta',exact:true}).click();
    await expect(page).not.toHaveURL(/\/registro$/);
    await page.goto('/eventos/'+event.id);
    await expect(page.getByRole('heading',{name:event.title,exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Sumar entrada',exact:true}).click();
    await page.getByRole('link',{name:'Continuar con la compra'}).click();
    await expect(page.getByRole('heading',{name:/Confirmá tu compra/})).toBeVisible();
    await page.getByLabel(/^Últimos 4 dígitos/).fill('4242');
    const response=page.waitForResponse(r=>r.url().endsWith('/api/orders')&&r.request().method()==='POST');
    await page.getByRole('button',{name:/Confirmar compra/}).click();
    const paid=await response;
    expect(paid.status()).toBe(201);
    const uiOrder=await paid.json();
    expect(uiOrder.tickets).toHaveLength(2);
    uiPurchased=true;
    await expect(page.getByRole('heading',{name:'¡Nos vemos en el evento!',exact:true})).toBeVisible();
    await expect(page.getByRole('button',{name:'Descargar PDF',exact:true})).toHaveCount(2);
    await page.getByRole('button',{name:'Ampliar código QR',exact:true}).first().click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    await screenshot(page,'qr-ampliado.png');
    await page.getByRole('button',{name:'Cerrar QR',exact:true}).click();
    await expect(page.locator('.ticket-qr > span svg').first()).toHaveCSS('width','13px');
    const downloaded=page.waitForEvent('download');
    await page.getByRole('button',{name:'Descargar PDF',exact:true}).first().click();
    const download=await downloaded;
    await download.saveAs(resolve(qa,'entrada-ui.pdf'));
    expect(readFileSync(resolve(qa,'entrada-ui.pdf')).subarray(0,5).toString()).toBe('%PDF-');
    await screenshot(page,'compra-confirmada.png');
    await page.setViewportSize({width:390,height:844});
    await noHorizontalOverflow(page);
    await screenshot(page,'compra-movil.png');
  });

  test('pago rechazado devuelve motivo y conserva disponibilidad', async ({page,request}) => {
    await login(page,email,password);
    const before=(await (await request.get('/api/events/'+event.id)).json()).sectors[0].available;
    await page.goto(`/compra/${event.id}?sector=${event.sectors[0].id}&cantidad=1`);
    await page.getByLabel(/^Últimos 4 dígitos/).fill('0000');
    await page.getByRole('button',{name:/Confirmar compra/}).click();
    await expect(page.getByText('Rechazada',{exact:true}).first()).toBeVisible();
    await expect(page.getByText(/cupos se liberaron/i)).toBeVisible();
    const after=(await (await request.get('/api/events/'+event.id)).json()).sectors[0].available;
    expect(after).toBe(before);
    await screenshot(page,'pago-rechazado.png');
  });

  test('organizador crea, edita, publica, consulta ventas y cancela', async ({page}) => {
    await login(page,'organizador@entradasya.test','Organizador123!');
    await page.goto('/organizador/nuevo');
    const title='Plan creado desde la interfaz '+run;
    await page.getByLabel('Nombre del evento').fill(title);
    await page.getByLabel('Fecha y hora (hora local)').fill('2027-12-10T19:00');
    await page.getByLabel('Lugar',{exact:true}).fill('Teatro de pruebas');
    await page.getByLabel('Descripción',{exact:true}).fill('Una experiencia de prueba para validar los tres pasos y el guardado real del organizador.');
    await page.getByRole('button',{name:'Definir sectores'}).click();
    await page.getByLabel('Precio (Bs)',{exact:true}).fill('65');
    await page.getByLabel('Cupo',{exact:true}).fill('8');
    await page.getByRole('button',{name:'Revisar evento'}).click();
    const response=page.waitForResponse(r=>r.url().endsWith('/api/events')&&r.request().method()==='POST');
    await page.getByRole('button',{name:'Guardar borrador',exact:true}).click();
    const created=await (await response).json();
    createdEvents.push(created.id);
    await expect(page).toHaveURL(/\/organizador$/);
    await page.getByRole('link',{name:'Editar '+title,exact:true}).click();
    await page.getByLabel('Nombre del evento').fill(title+' editado');
    await page.getByRole('button',{name:'Definir sectores'}).click();
    await page.getByRole('button',{name:'Revisar evento'}).click();
    await page.getByRole('button',{name:'Publicar evento',exact:true}).click();
    await expect(page).toHaveURL(/\/organizador$/);
    await screenshot(page,'organizador-desktop.png');
    await page.goto(`/organizador/eventos/${event.id}/ventas`);
    await expect(page.getByRole('heading',{name:event.title,exact:true})).toBeVisible();
    await expect(page.getByText('Entradas vendidas',{exact:true})).toBeVisible();
    await expect(page.locator('.stat-card').filter({hasText:'Entradas vendidas'}).locator('strong')).toHaveText(uiPurchased?'4':'2');
    await screenshot(page,'ventas.png');
    await page.goto('/organizador');
    await page.getByRole('button',{name:'Cancelar '+title+' editado',exact:true}).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button',{name:'Cancelar evento',exact:true}).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    await page.setViewportSize({width:390,height:844});
    await noHorizontalOverflow(page);
    await screenshot(page,'organizador-movil.png');
  });

  test('portero: entrada válida, duplicado con hora y código inválido', async ({page}) => {
    await page.setViewportSize({width:390,height:844});
    await login(page,'portero@entradasya.test','Portero123!');
    await page.goto('/puerta');
    await page.getByLabel('Evento que estás recibiendo').selectOption(event.id);
    await page.getByLabel('Código de la entrada',{exact:true}).fill(order.tickets[0].code);
    await page.getByRole('button',{name:'Validar entrada',exact:true}).click();
    await expect(page.getByRole('heading',{name:'¡Adelante, a vivirlo!',exact:true})).toBeVisible();
    await screenshot(page,'puerta-permitida.png');
    await page.getByLabel('Código de la entrada',{exact:true}).fill(order.tickets[0].code);
    await page.getByRole('button',{name:'Validar entrada',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Esta entrada ya fue utilizada',exact:true})).toBeVisible();
    await expect(page.getByText(/Primer ingreso:/)).toBeVisible();
    await screenshot(page,'puerta-duplicada.png');
    await page.getByLabel('Código de la entrada',{exact:true}).fill('EY-00000000-0000-4000-8000-000000000000');
    await page.getByRole('button',{name:'Validar entrada',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Código no válido',exact:true})).toBeVisible();
    await noHorizontalOverflow(page);
  });

  test('lector de cámara decodifica un QR real con video sintético', async ({page}) => {
    await login(page,email,password);
    await page.goto('/compras/'+order.id);
    await expect(page.locator('.ticket-qr > svg')).toHaveCount(2);
    const qrCamera=(await page.locator('.ticket-qr > svg').nth(1).screenshot()).toString('base64');
    await page.addInitScript((png) => {
      navigator.mediaDevices.getUserMedia=async()=>{
        const canvas=document.createElement('canvas');canvas.width=800;canvas.height=800;
        const context=canvas.getContext('2d')!;
        const image=new Image();image.src='data:image/png;base64,'+png;
        await image.decode();
        context.imageSmoothingEnabled=false;
        const draw=()=>{context.fillStyle='white';context.fillRect(0,0,800,800);context.drawImage(image,100,100,600,600);};
        draw();const timer=setInterval(draw,32);const stream=canvas.captureStream(30);
        stream.getVideoTracks()[0].addEventListener('ended',()=>clearInterval(timer));return stream;
      };
    },qrCamera);
    await login(page,'portero@entradasya.test','Portero123!');
    await page.goto('/puerta');
    await page.getByLabel('Evento que estás recibiendo').selectOption(event.id);
    await page.getByRole('button',{name:'Activar cámara',exact:true}).click();
    await expect(page.getByRole('heading',{name:'¡Adelante, a vivirlo!',exact:true})).toBeVisible({timeout:15000});
    await expect(page.getByRole('button',{name:'Activar cámara',exact:true})).toBeVisible();
  });

  test('compra sin snapshot conserva motivo y muestra fechas seguras', async ({page,request}) => {
    await login(page,email,password);
    const token=await page.evaluate(()=>localStorage.getItem('entradasya.session'));
    const missingEvent=crypto.randomUUID();
    const response=await request.post('/api/orders',{headers:{Authorization:`Bearer ${token}`,'Idempotency-Key':crypto.randomUUID()},data:{eventId:missingEvent,sectorId:event.sectors[0].id,quantity:1,cardLast4:'4242'}});
    expect(response.status()).toBe(404);
    const list=await (await request.get('/api/orders',{headers:{Authorization:`Bearer ${token}`}})).json();
    const rejected=list.items.find((item:{eventId:string})=>item.eventId===missingEvent);
    expect(rejected.status).toBe('rechazada');
    const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto('/compras/'+rejected.id);
    await expect(page.getByRole('heading',{name:'Detalle de compra',exact:true})).toBeVisible();
    await expect(page.getByText(/Fecha por confirmar/).first()).toBeVisible();
    await expect(page.getByText(rejected.failureReason,{exact:true})).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('sesión inválida y fallo de red muestran recuperación', async ({page}) => {
    await login(page,email,password);
    await page.evaluate(()=>localStorage.setItem('entradasya.session','token-invalido'));
    await page.goto('/compras');
    await expect(page).toHaveURL(/\/login/);
    await page.route('**/api/events*', route=>route.abort('connectionrefused'));
    await page.goto('/');
    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(page.getByRole('button',{name:'Volver a intentar',exact:true}).first()).toBeVisible();
    await page.unroute('**/api/events*');
    await page.getByRole('button',{name:'Volver a intentar',exact:true}).first().click();
    await expect(page.getByRole('heading',{name:'Noche Andina',exact:true}).last()).toBeAttached();
  });
});
