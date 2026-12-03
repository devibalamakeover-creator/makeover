import { createClient } from 'npm:@supabase/supabase-js@2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS') return new Response(null,{headers:cors});
 if(req.method!=='POST') return reply({error:'Method not allowed'},405);
 try {
 const token=req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token) return reply({error:'Authentication required'},401);
 const url=Deno.env.get('SUPABASE_URL')!, key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:user,error:authError}=await db.auth.getUser(token);
 if(authError||!user.user) return reply({error:'Authentication required'},401);
 // Single trusted parlour; explicitly allow staff emails for paid SMS actions.
 const allowed=(Deno.env.get('SMS_ALLOWED_EMAILS')||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 if(!allowed.includes(user.user.email?.toLowerCase()||'')) return reply({error:'SMS sender not authorised'},403);
 const {appointmentId}=await req.json();
 if(typeof appointmentId!=='string'||! /^[0-9a-f-]{36}$/i.test(appointmentId)) return reply({error:'Invalid booking ID'},400);
 const sid=Deno.env.get('TWILIO_ACCOUNT_SID'), secret=Deno.env.get('TWILIO_AUTH_TOKEN'), from=Deno.env.get('TWILIO_FROM'), address=Deno.env.get('PARLOUR_ADDRESS');
const missingSecrets = [
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'TWILIO_FROM',
    'PARLOUR_ADDRESS'
].filter(name => !Deno.env.get(name)?.trim());

if (missingSecrets.length > 0) {
    return reply({
        status: 'pending',
        message: 'SMS configuration missing',
        missing: missingSecrets
    });
}
 const {data:b,error}=await db.from('appointments').select('id,status,sms_status,booked_amount,appointment_date,appointment_time,customers(name,phone,sms_consent),services(name)').eq('id',appointmentId).single();
 if(error||!b) return reply({error:'Booking unavailable'},404);
 if(b.sms_status!=='pending'||b.status!=='Booked') return reply({status:b.sms_status});
 const customer=Array.isArray(b.customers)?b.customers[0]:b.customers, service=Array.isArray(b.services)?b.services[0]:b.services;
 let phone=String(customer?.phone||'').replace(/[\s()-]/g,'');
 if(/^[6-9]\d{9}$/.test(phone)) phone='+91'+phone;
 if(!customer?.sms_consent||!/^\+91[6-9]\d{9}$/.test(phone)||!service?.name||b.booked_amount==null) return reply({status:'pending',message:'Customer consent, valid Indian mobile and booking details required'});
 const {data:claimed,error:claimError}=await db.rpc('claim_booking_sms',{p_id:appointmentId});
 if(claimError) return reply({error:'Could not claim notification'},500);
 if(!claimed) return reply({status:'already_claimed'});
 const body=`DEVIBALA MAKEOVER: You have successfully booked ${service.name} for Rs.${Number(b.booked_amount).toFixed(2)}. Appointment: ${b.appointment_date} at ${String(b.appointment_time).slice(0,5)} IST. Location: ${address}.`;
 const params=new URLSearchParams({To:phone,From:from,Body:body});
 for(const [env,param] of [['TWILIO_DLT_ENTITY_ID','DltEntityId'],['TWILIO_DLT_TEMPLATE_ID','DltTemplateId']]){const v=Deno.env.get(env);if(v)params.set(param,v);}
 let status='unknown', providerId=null;
 try {const res=await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,{method:'POST',headers:{Authorization:'Basic '+btoa(`${sid}:${secret}`),'Content-Type':'application/x-www-form-urlencoded'},body:params,signal:AbortSignal.timeout(15000)});const result=await res.json();status=res.ok&&result.sid?'submitted':res.status>=400&&res.status<500?'failed':'unknown';providerId=result.sid||null;}catch(_){/* ambiguous: never auto retry */}
 const {error:saveError}=await db.from('appointments').update({sms_status:status,sms_provider_id:providerId}).eq('id',appointmentId).eq('sms_status','sending');
 return reply({status:saveError?'unknown':status});
 }catch(_){return reply({error:'Notification request failed'},500);}
});
