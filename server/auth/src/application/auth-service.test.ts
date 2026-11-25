import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AuthService } from './auth-service.js';
import type { StoredUser } from '../domain/user.js';
test('registro normaliza correo, solo crea cliente y no expone hash',async()=>{
 const store=new Map<string,StoredUser>();
 const users={findByEmail:async(email:string)=>[...store.values()].find(u=>u.email===email)??null,findById:async(id:string)=>store.get(id)??null,create:async(u:StoredUser)=>{store.set(u.id,u);return u;}};
 const passwords={hash:async(p:string)=>'hash:'+p,verify:async(p:string,h:string)=>h==='hash:'+p};
 const s=new AuthService(users,passwords,{sign:u=>'token:'+u.id});
 const session=await s.register(' Ana ','ANA@EXAMPLE.TEST','Password123!');
 assert.equal(session.user.role,'cliente');assert.equal(session.user.email,'ana@example.test');assert.equal(session.user.name,'Ana');assert.equal('passwordHash' in session.user,false);
 await assert.rejects(s.register('Ana','ana@example.test','Password123!'),{status:409});
 await assert.rejects(s.login('ana@example.test','incorrecta'),{status:401});
 assert.deepEqual((await s.login(' ANA@example.test ','Password123!')).user,session.user);
});
