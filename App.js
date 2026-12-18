import React, { useEffect, useState, useRef } from 'react';
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity,
  ScrollView, StyleSheet, Alert, ActivityIndicator, Platform, Linking, Modal, Image
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import ProductCatalogue from './ProductCatalogue';
import { supabase, isSupabaseConfigured } from './lib/supabase';

const COLORS = {
  primary: '#D94F79', dark: '#63263D', bg: '#FFF5F7',
  white: '#FFFFFF', muted: '#8B7480', border: '#F1DCE3',
  green: '#21865B'
};
function notify(title,message,buttons){ if(Platform.OS==='web'){ if(buttons){if(window.confirm(title+'\n'+message))buttons[buttons.length-1].onPress?.();}else window.alert(title+'\n'+message); }else Alert.alert(title,message,buttons); }
const tabs = ['Home', 'Customers', 'Services', 'Bookings', 'Products', 'Payments', 'Reports'];

  function Field({label, value, onChangeText, placeholder, keyboardType}) {
    return <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'} keyboardType={keyboardType || 'default'} style={styles.input} placeholderTextColor="#B9A6AE" />
    </View>;
  }
  function Button({title, onPress, secondary, disabled = false}) {
    return <TouchableOpacity style={[styles.button, secondary && styles.secondaryButton, disabled && {opacity:0.5}]} onPress={onPress} disabled={disabled}>
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text>
    </TouchableOpacity>;
  }
  function Card({children, style}) { return <View style={[styles.card, style]}>{children}</View>; }
  function Heading({children}) { return <Text style={styles.heading}>{children}</Text>; }

function InstallAppButton() {
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const refresh = () => setInstalled(window.makeoverInstall?.isInstalled() || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true);
    refresh();
    window.addEventListener('makeover-install-change', refresh);
    return () => window.removeEventListener('makeover-install-change', refresh);
  }, []);
  if (Platform.OS !== 'web' || installed) return null;
  return <View style={styles.installWrap}>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Install App" activeOpacity={0.75} style={styles.installButton} onPress={() => {
      if (window.makeoverInstall) window.makeoverInstall.install();
      else notify('Install App', 'Open the deployed HTTPS website in Chrome, Edge or Safari to install the app.');
    }}>
      <Text style={styles.installIcon} accessibilityElementsHidden>⤓</Text>
      <Text style={styles.installText}>Install App</Text>
    </TouchableOpacity>
  </View>;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    let alive = true, changed = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => { changed = true; if (alive) { setSession(next); setReady(true); } });
    supabase.auth.getSession().then(({data}) => { if (alive && !changed) { setSession(data.session); setReady(true); } }).catch(() => { if (alive) setReady(true); });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);
  if (!isSupabaseConfigured) return <SafeAreaView style={styles.safe}><Text style={styles.empty}>Configure Supabase in .env and restart Expo.</Text></SafeAreaView>;
  if (!ready) return <ActivityIndicator style={{marginTop:40}} color={COLORS.primary}/>;
  if (!session) return <Login/>;
  return <Workspace key={session.user.id} userId={session.user.id}/>;
}
function Login() {
  const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  async function login(){ if(busy)return; setBusy(true);setError(''); try { const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;if(!data?.session?.access_token)throw new Error('Login session not generated.'); } catch(e){setError(e.message);}finally{setBusy(false);} }
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={{flexGrow:1,justifyContent:'center',padding:24}} keyboardShouldPersistTaps="handled"><View style={{width:'100%',maxWidth:420,alignSelf:'center'}}><Image source={require('./assets/brand-logo.png')} style={styles.loginLogo} accessibilityLabel="Devibala Makeover logo"/><Text style={styles.brand}>DEVIBALA MAKEOVER</Text><Text style={styles.subheading}>Sign in to your beauty parlour</Text><Card><Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="Email address"/><Text style={styles.label}>Password</Text><TextInput style={styles.input} secureTextEntry value={password} onChangeText={setPassword} placeholder="Password" autoCapitalize="none"/><Text accessibilityRole="alert" style={styles.deleteText}>{error}</Text><Button title={busy?'Signing in…':'Login'} onPress={login} disabled={busy}/><InstallAppButton/></Card></View></ScrollView></SafeAreaView>;
}
function Workspace({userId}) {
  const routeToTab = {
  '/': 'Home',
  '/customers': 'Customers',
  '/services': 'Services',
  '/bookings': 'Bookings',
  '/products': 'Products',
  '/payments': 'Payments',
  '/reports': 'Reports',
};

const tabToRoute = {
  Home: '/',
  Customers: '/customers',
  Services: '/services',
  Bookings: '/bookings',
  Products: '/products',
  Payments: '/payments',
  Reports: '/reports',
};

const [tab, setTab] = useState(() => {
  if (Platform.OS === 'web') {
    return routeToTab[window.location.pathname] || 'Home';
  }
  return 'Home';
});

  // Keep the selected tab in sync with the browser URL (web only).
  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const handlePopState = () => {
      const currentTab = routeToTab[window.location.pathname] || 'Home';
      setTab(currentTab);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Update the tab and URL together. Native app navigation remains unchanged.
  function handleTabChange(selectedTab) {
    setTab(selectedTab);

    if (Platform.OS === 'web') {
      const route = tabToRoute[selectedTab];
      if (route && window.location.pathname !== route) {
        window.history.pushState({}, '', route);
      }
    }
  }
  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [payments, setPayments] = useState([]);
  const [consent, setConsent] = useState(false);
  const [paymentAmounts, setPaymentAmounts] = useState({});
  const [actionBusy, setActionBusy] = useState(false);
  const actionLock = useRef(false);
  const [edit,setEdit]=useState(null);
  const [bookingPopup,setBookingPopup]=useState(null);
  const [priceFix,setPriceFix]=useState(null);
  const [verifiedPrice,setVerifiedPrice]=useState('');
  const [reportMonth,setReportMonth]=useState('');
  const [reportDraft,setReportDraft]=useState('');
  const [reportEditing,setReportEditing]=useState(false);
  const patchEdit=(key,value)=>setEdit(old=>old?{...old,[key]:value}:old);
  function editCustomer(c){setEdit({kind:'customer',id:c.id,name:c.name,phone:c.phone||'',consent:!!c.whatsapp_consent});}
  function editService(s){setEdit({kind:'service',id:s.id,name:s.name,price:String(s.price)});}
  function editBooking(b){setEdit({kind:'booking',id:b.id,customerId:b.customer_id,serviceId:b.service_id,date:b.appointment_date,time:String(b.appointment_time).slice(0,5),notes:b.notes||'',status:b.status,original:b});}
  function editPayment(p){setEdit({kind:'payment',id:p.id,amount:String(p.amount),reason:''});}
  async function saveEdit(){return runAction(async()=>{
    const e=edit;if(!e)return;
    let result;
    if(e.kind==='customer'){
      if(!e.name.trim())throw Error('Enter customer name.');
      if(e.consent&&!/^(?:\+?91)?[6-9]\d{9}$/.test(e.phone.replace(/[\s()-]/g,'')))throw Error('Enter a valid Indian mobile number for WhatsApp.');
      result=await supabase.from('customers').update({name:e.name.trim(),phone:e.phone.trim(),whatsapp_consent:e.consent}).eq('id',e.id).select('id').single();
    }else if(e.kind==='service'){
      if(!e.name.trim()||!/^\d+(\.\d{1,2})?$/.test(e.price)||Number(e.price)>99999999.99)throw Error('Enter service name and valid price.');
      result=await supabase.from('services').update({name:e.name.trim(),price:Number(e.price)}).eq('id',e.id).select('id').single();
    }else if(e.kind==='booking'){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time))throw Error('Use YYYY-MM-DD and HH:MM.');
      result=await supabase.rpc('edit_makeover_booking',{p_id:e.id,p_customer:e.customerId,p_service:e.serviceId,p_date:e.date,p_time:e.time,p_notes:e.notes.trim(),p_status:e.status});
    }else{
      if(!/^\d+(\.\d{1,2})?$/.test(e.amount)||Number(e.amount)<=0||!e.reason.trim())throw Error('Enter a positive amount and correction reason.');
      result=await supabase.rpc('correct_makeover_payment',{p_id:e.id,p_amount:Number(e.amount),p_reason:e.reason.trim()});
    }
    if(result.error)throw result.error;
    setEdit(null);await loadData();notify('Saved','Changes saved successfully.');
  });}
  function renderEdit(){if(!edit)return null;const e=edit;return <Modal visible animationType="slide" onRequestClose={()=>{if(!actionBusy)setEdit(null);}}><SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Heading>Edit {e.kind}</Heading><Card>
    {(e.kind==='customer'||e.kind==='service')&&<Field label="Name" value={e.name} onChangeText={v=>patchEdit('name',v)}/>}
    {e.kind==='customer'&&<><Field label="Mobile number" value={e.phone} onChangeText={v=>setEdit(old=>({...old,phone:v,consent:v===old.phone?old.consent:false}))} keyboardType="phone-pad"/><Button title={e.consent?'WhatsApp consent: Yes':'WhatsApp consent: No'} secondary onPress={()=>patchEdit('consent',!e.consent)}/><Text style={styles.itemMeta}>Obtain consent before enabling; changing the phone clears consent.</Text></>}
    {e.kind==='service'&&<><Field label="Price (₹)" value={e.price} onChangeText={v=>patchEdit('price',v)} keyboardType="numeric"/><Text style={styles.itemMeta}>Existing booking prices are preserved.</Text></>}
    {e.kind==='booking'&&<><Text style={styles.label}>Customer</Text><ScrollView horizontal style={styles.choiceScroll}>{customers.map(c=><TouchableOpacity key={c.id} onPress={()=>patchEdit('customerId',c.id)} style={[styles.choice,e.customerId===c.id&&styles.choiceActive]}><Text style={[styles.choiceText,e.customerId===c.id&&styles.choiceTextActive]}>{c.name}</Text></TouchableOpacity>)}</ScrollView><Text style={styles.label}>Service</Text><ScrollView horizontal style={styles.choiceScroll}>{services.map(s=><TouchableOpacity key={s.id} onPress={()=>patchEdit('serviceId',s.id)} style={[styles.choice,e.serviceId===s.id&&styles.choiceActive]}><Text style={[styles.choiceText,e.serviceId===s.id&&styles.choiceTextActive]}>{s.name} · ₹{s.price}</Text></TouchableOpacity>)}</ScrollView><Field label="Date (YYYY-MM-DD)" value={e.date} onChangeText={v=>patchEdit('date',v)}/><Field label="Time (HH:MM)" value={e.time} onChangeText={v=>patchEdit('time',v)}/><Field label="Notes" value={e.notes} onChangeText={v=>patchEdit('notes',v)}/><Text style={styles.label}>Booking status</Text>{['Booked','Completed','Cancelled'].map(v=><Button key={v} title={(e.status===v?'✓ ':'')+v} secondary={e.status!==v} onPress={()=>patchEdit('status',v)}/>)}<Text style={styles.itemMeta}>Paid bookings cannot change customer/service or be cancelled. Service changes on unpaid bookings use the new service price. Completed/cancelled bookings cannot be rewritten.</Text></>}
    {e.kind==='payment'&&<><Field label="Correct received amount (₹)" value={e.amount} onChangeText={v=>patchEdit('amount',v)} keyboardType="numeric"/><Field label="Correction reason (required)" value={e.reason} onChangeText={v=>patchEdit('reason',v)}/><Text style={styles.itemMeta}>Original amount and correction reason are retained in the audit history. This is not a refund.</Text></>}
    <Button title={actionBusy?'Saving…':'Save changes'} disabled={actionBusy} onPress={saveEdit}/><Button title="Cancel edit" secondary disabled={actionBusy} onPress={()=>setEdit(null)}/></Card></ScrollView></SafeAreaView></Modal>;}

  async function runAction(action) {
    if (actionLock.current) return;
    actionLock.current = true; setActionBusy(true);
    try { await action(); } catch (e) { notify('Error', e.message || String(e)); }
    finally { actionLock.current = false; setActionBusy(false); }
  }
  async function openWhatsApp(customer, message) {
    if (loadErrors.customers) return notify('Refresh required', 'Customer data is unavailable. Refresh before sharing.');
    if (!customer?.whatsapp_consent) return notify('Consent required', 'Enable WhatsApp consent in Customers after obtaining permission.');
    let number = String(customer.phone || '').replace(/[\s()+-]/g, '');
    if (/^[6-9]\d{9}$/.test(number)) number = '91' + number;
    if (!/^91[6-9]\d{9}$/.test(number)) return notify('Invalid mobile', 'Enter a valid Indian mobile number.');
    const text = encodeURIComponent(message);
    const webUrl = `https://wa.me/${number}?text=${text}`;
    try {
      if (Platform.OS === 'web') {
        window.location.assign(webUrl);
      } else {
        // Open the installed WhatsApp app first; use HTTPS only as fallback.
        try { await Linking.openURL(`whatsapp://send?phone=${number}&text=${text}`); }
        catch (_) { await Linking.openURL(webUrl); }
      }
    } catch (_) {
      notify('WhatsApp unavailable', 'Install and sign in to WhatsApp, then try again. Booking and payment records are unchanged.');
    }
  }
  function startPriceFix(b){setVerifiedPrice('');setPriceFix(b);}
  async function saveVerifiedPrice(){return runAction(async()=>{
    if(!priceFix||!/^\d+(\.\d{1,2})?$/.test(verifiedPrice.trim())||Number(verifiedPrice)>99999999.99)throw Error('Enter the actual agreed booking amount.');
    const {error}=await supabase.rpc('reconcile_makeover_price',{p_id:priceFix.id,p_amount:Number(verifiedPrice)});
    if(error)throw error;setPriceFix(null);await loadData();notify('Saved','Booking amount verified. You can now share the confirmation.');
  });}
  function shareBooking(b) {
    const customer = customers.find(c => c.id === b.customer_id);
    const address = (process.env.EXPO_PUBLIC_PARLOUR_ADDRESS || '').trim();
    if (!address) return notify('Address required', 'Set EXPO_PUBLIC_PARLOUR_ADDRESS in .env and restart Expo.');
    if (b.status !== 'Booked' || b.booked_amount == null || !b.services?.name) return notify('Booking unavailable', 'Valid booking details and verified price required.');
    return openWhatsApp(customer, `DEVIBALA MAKEOVER – Booking Confirmation\nDear ${customer?.name || 'Customer'},\nYour appointment is confirmed.\nBooking status: Confirmed\nService: ${b.services.name}\nAmount: ${money(b.booked_amount)}\nDate: ${b.appointment_date}\nTime: ${String(b.appointment_time).slice(0,5)} IST\nLocation: ${address}\nThank you for choosing DEVIBALA MAKEOVER!`);
  }
  function sharePending(c, rows) {
    if (!totalsValid || loadErrors.customers || unknown > 0 && bookings.some(b=>b.customer_id===c.id && b.status!=='Cancelled' && b.booked_amount==null)) return notify('Reconciliation required', 'Refresh data and reconcile missing booking prices before sharing a balance.');
    const total = sum(rows.map(b=>cents(b.booked_amount)));
    const paid = sum(rows.map(b=>paidBy[b.id]||0));
    const due = sum(rows.map(pendingFor));
    if (due <= 0) return;
    return openWhatsApp(c, `DEVIBALA MAKEOVER – Payment Reminder\nDear ${c.name},\nTotal amount: ${money(total/100)}\nPaid amount: ${money(paid/100)}\nPending balance: ${money(due/100)}\nKindly arrange payment at your convenience. Thank you!`);
  }
  async function collectPayment(b) {
    return runAction(async()=>{
      const value = String(paymentAmounts[b.id] || '').trim();
      if (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value)<=0) throw new Error('Enter a positive payment amount.');
      const {error}=await supabase.rpc('record_booking_payment',{p_appointment:b.id,p_amount:Number(value)});
      if(error) throw error;
      setPaymentAmounts(old=>({...old,[b.id]:''}));
      await loadData(); notify('Payment recorded','Collection saved successfully.');
    });
  }
  async function completeBooking(b) {
    return runAction(async()=>{
      const {data,error}=await supabase.from('appointments').update({status:'Completed'}).eq('id',b.id).eq('status','Booked').select('id');
      if(error) throw error;
      if(!data?.length) throw new Error('Booking already changed. Refresh data.');
      await loadData();
    });
  }
  async function changeConsent(c) {
    return runAction(async()=>{
      const {error}=await supabase.from('customers').update({whatsapp_consent:!c.whatsapp_consent}).eq('id',c.id);
      if(error) throw error; await loadData();
    });
  }

  const [loadErrors, setLoadErrors] = useState({});
  const requestId = useRef(0);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [price, setPrice] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [bookingDate, setBookingDate] = useState(new Date().toISOString().slice(0,10));
  const [bookingTime, setBookingTime] = useState('10:00');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (isSupabaseConfigured) void loadData();
    return () => { requestId.current += 1; };
  }, []);

  async function loadData() {
    const request = ++requestId.current;
    setLoading(true);
    const queries = [
      ['customers', setCustomers, () => supabase.from('customers').select('*').order('created_at', { ascending: false })],
      ['services', setServices, () => supabase.from('services').select('*').order('name')],
      ['appointments', setBookings, () => supabase.from('appointments').select('*, customers(name), services(name, price)').order('appointment_date', { ascending: true })],
      ['booking_payments', setPayments, () => supabase.from('booking_payments').select('*').order('paid_at', { ascending: false })]
    ];
    try {
      const results = await Promise.allSettled(queries.map(async ([table, setter, query]) => {
        const rows=[];
        for(let offset=0;;offset+=100){
          const {data,error}=await query().order('id').range(offset,offset+99);
          if(error) throw error;
          rows.push(...(data||[]));
          if(!data || data.length<100) return rows;
        }
      }));
      if (request !== requestId.current) return;
      const errors = {};
      results.forEach((result, index) => {
        const [table, setter] = queries[index];
        if (result.status === 'fulfilled') setter(result.value);
        else {
          const e = result.reason;
          errors[table] = [e?.code, e?.message || String(e), e?.hint].filter(Boolean).join(' — ');
          console.error('Load failed:', table, errors[table]);
        }
      });
      setLoadErrors(errors);
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }

  async function addCustomer() {
    if (!name.trim()) return notify('Required', 'Enter customer name.');
    if (!isSupabaseConfigured) return notify('Setup required', 'Add your Supabase URL and key in the .env file.');
    const { error } = await supabase.from('customers').insert({ name: name.trim(), phone: phone.trim(), whatsapp_consent: consent });
    if (error) return notify('Error', error.message);
    setName(''); setPhone(''); setConsent(false); loadData();
  }

  async function addService() {
    if (!serviceName.trim() || !price.trim() || !Number.isFinite(Number(price)) || Number(price)<0) return notify('Required', 'Enter service name and price.');
    if (!isSupabaseConfigured) return notify('Setup required', 'Configure Supabase in .env first.');
    const { error } = await supabase.from('services').insert({ name: serviceName.trim(), price: Number(price) });
    if (error) return notify('Error', error.message);
    setServiceName(''); setPrice(''); loadData();
  }

  async function addBooking() {
    if (loading || loadErrors.customers || loadErrors.services || !customers.some(c => c.id === customerId) || !services.some(s => s.id === serviceId)) return notify('Required', 'Select a customer and service.');
    if (!isSupabaseConfigured) return notify('Setup required', 'Configure Supabase in .env first.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(bookingTime)) return notify('Invalid date/time','Use YYYY-MM-DD and HH:MM.');
    return runAction(async()=>{
      const {data,error}=await supabase.rpc('create_makeover_booking',{p_customer:customerId,p_service:serviceId,p_date:bookingDate,p_time:bookingTime,p_notes:note.trim()});
      if(error) throw error;
      const saved = Array.isArray(data) ? data[0] : data;
      if (!saved?.id || saved.booked_amount == null) { await loadData(); throw Error('Booking response is missing the saved price. Check booking list before retrying.'); }
      setNote(''); setCustomerId(''); setServiceId('');
      handleTabChange('Bookings');
      setBookingPopup({...saved, services:{name:services.find(s=>s.id===saved.service_id)?.name}});
      await loadData();
    });
  }

  function deleteRecord(kind,id) {
    if(actionLock.current||loading)return;
    const detail=kind==='payment'?'Only delete an incorrectly recorded payment, not an actual refund. Totals will be recalculated and an audit record retained.': 'This action cannot be undone. Linked bookings or payments must be resolved first.';
    notify(`Delete ${kind}?`,detail,[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>runAction(async()=>{
      const {error}=await supabase.rpc('delete_makeover_record',{p_kind:kind,p_id:id});if(error)throw error;
      if(kind==='customer'&&customerId===id)setCustomerId('');if(kind==='service'&&serviceId===id)setServiceId('');
      await loadData();notify('Deleted',`${kind} deleted successfully.`);
    })}]);
  }
  function deleteCustomer(id){deleteRecord('customer',id);}

  const dateKey = value => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value)).filter(p=>p.type!=='literal').reduce((o,p)=>({...o,[p.type]:p.value}),{});
  const indiaDay = value => { const d=dateKey(value); return `${d.year}-${d.month}-${d.day}`; };
  const today=indiaDay(new Date());
  const month=today.slice(0,7);
  const todayBookings=bookings.filter(b=>b.appointment_date===today && b.status!=='Cancelled').length;
  const money=v=>'₹'+Number(v||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const cents=v=>Math.round(Number(v||0)*100);
  const sum=arr=>arr.reduce((a,b)=>a+b,0);
  const paidBy={}; payments.forEach(p=>{paidBy[p.appointment_id]=(paidBy[p.appointment_id]||0)+cents(p.amount);});
  const billable=bookings.filter(b=>b.status!=='Cancelled' && b.booked_amount!=null);
  const unknown=bookings.filter(b=>b.status!=='Cancelled' && b.booked_amount==null).length;
  const pendingFor=b=>Math.max(0,cents(b.booked_amount)-(paidBy[b.id]||0));
  const pending=sum(billable.map(pendingFor));
  const collected=sum(payments.map(p=>cents(p.amount)));
  const monthlyCollected=sum(payments.filter(p=>indiaDay(p.paid_at).startsWith(month)).map(p=>cents(p.amount)));
  const earned= billable.filter(b=>b.status==='Completed' && b.completed_at);
  const revenue=sum(earned.filter(b=>indiaDay(b.completed_at).startsWith(month)).map(b=>cents(b.booked_amount)));
  const monthMap={};
  function monthRow(m){return monthMap[m]||(monthMap[m]={earned:0,collected:0});}
  earned.forEach(b=>{monthRow(indiaDay(b.completed_at).slice(0,7)).earned+=cents(b.booked_amount);});
  payments.forEach(p=>{monthRow(indiaDay(p.paid_at).slice(0,7)).collected+=cents(p.amount);});
  monthRow(month);
  const months=Object.keys(monthMap).sort().reverse();
  const average=sum(months.map(m=>monthMap[m].earned))/months.length;
  const totalsValid=!loadErrors.appointments&&!loadErrors.booking_payments;
  function financialNotice(){return <>{!totalsValid && <Text style={styles.deleteText}>Financial records unavailable or outdated. Do not rely on these totals.</Text>}{unknown>0&&<Text style={styles.itemMeta}>{unknown} historical booking(s) have no verified price and are excluded from totals. Reconcile historical records first.</Text>}</>;}
  function renderPayments(){return <><Heading>Pending fees · {totalsValid?money(pending/100):'Unavailable'}</Heading>{financialNotice()}
    {customers.map(c=>{const rows=billable.filter(b=>b.customer_id===c.id);if(!rows.length)return null;return <Card key={c.id}><Text style={styles.itemTitle}>{c.name}</Text><Text style={styles.itemMeta}>Total: {money(sum(rows.map(b=>cents(b.booked_amount)))/100)} · Paid: {money(sum(rows.map(b=>paidBy[b.id]||0))/100)}</Text><Text style={styles.price}>Pending: {money(sum(rows.map(pendingFor))/100)}</Text>{sum(rows.map(pendingFor))>0&&<Button title="WhatsApp payment reminder" disabled={actionBusy||!totalsValid||!!loadErrors.customers} onPress={()=>sharePending(c,rows)}/>}{rows.map(b=><View key={b.id} style={{marginTop:12}}><Text style={styles.itemTitle}>{b.services?.name||'Service'} · {b.appointment_date}</Text><Text style={styles.itemMeta}>Pending {money(pendingFor(b)/100)}</Text>{pendingFor(b)>0&&<><Field label="Amount received (₹)" value={paymentAmounts[b.id]||''} onChangeText={v=>setPaymentAmounts(old=>({...old,[b.id]:v}))} keyboardType="numeric"/><Button title="Record payment" disabled={actionBusy||!totalsValid} onPress={()=>collectPayment(b)}/></>}</View>)}</Card>;})}
    <Heading>Collection history</Heading>{payments.map(p=><Card key={p.id}><Text style={styles.itemTitle}>{bookings.find(b=>b.id===p.appointment_id)?.customers?.name||'Customer'} · {money(p.amount)}</Text><Text style={styles.itemMeta}>{indiaDay(p.paid_at)}</Text><Button title="Correct payment" secondary disabled={actionBusy||!totalsValid} onPress={()=>editPayment(p)}/><Button title="Delete incorrect payment" secondary disabled={actionBusy} onPress={()=>deleteRecord('payment',p.id)}/></Card>)}
    </>;}
  function renderReports(){return <><Heading>Monthly revenue report</Heading>{financialNotice()}<Card><Text style={styles.itemMeta}>Monthly rows filter: {reportMonth||'All months'}</Text><Button title="Edit report filter" secondary onPress={()=>{setReportDraft(reportMonth);setReportEditing(true);}}/>{reportEditing&&<><Field label="Month (YYYY-MM, blank for all)" value={reportDraft} onChangeText={setReportDraft}/><Button title="Apply filter" onPress={()=>{if(reportDraft&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(reportDraft))return notify('Invalid month','Use YYYY-MM.');setReportMonth(reportDraft);setReportEditing(false);}}/><Button title="Cancel" secondary onPress={()=>setReportEditing(false)}/></>}</Card><Card><Text style={styles.itemTitle}>All-time average monthly revenue: {money(average/100)}</Text><Text style={styles.itemMeta}>Average over months with recorded earnings or collections, including current month. Earnings are completed service charges.</Text><Text style={styles.price}>Total collections: {money(collected/100)}</Text></Card>{months.filter(m=>!reportMonth||m===reportMonth).map(m=><Card key={m}><Text style={styles.itemTitle}>{m}</Text><Text style={styles.itemMeta}>Earnings: {money(monthMap[m].earned/100)}</Text><Text style={styles.price}>Collections: {money(monthMap[m].collected/100)}</Text></Card>)}<Heading>Pending payment report</Heading><Card><Text style={styles.price}>Total pending: {money(pending/100)}</Text></Card>{customers.map(c=>{const n=sum(billable.filter(b=>b.customer_id===c.id).map(pendingFor));return n>0?<Card key={c.id}><Text style={styles.itemTitle}>{c.name}</Text><Text style={styles.price}>{money(n/100)}</Text></Card>:null;})}</>;}

  function renderHome() {
    return <>
      <Card><Text style={styles.welcome}>Welcome back 👋</Text>
      <Text style={styles.subheading}>Your parlour at a glance</Text><InstallAppButton/></Card>
      <View style={styles.statsRow}>
        <Card style={styles.statCard}><Text style={styles.statNumber}>{customers.length}</Text><Text style={styles.statLabel}>Customers</Text></Card>
        <Card style={styles.statCard}><Text style={styles.statNumber}>{todayBookings}</Text><Text style={styles.statLabel}>Today's bookings</Text></Card>
      </View>
      <View style={styles.statsRow}>
        <Card style={styles.statCard}><Text style={styles.statNumber}>{services.length}</Text><Text style={styles.statLabel}>Services</Text></Card>
        <Card style={styles.statCard}><Text style={styles.statNumber}>{money(revenue/100)}</Text><Text style={styles.statLabel}>This month earnings</Text></Card>
      </View>
      <View style={styles.statsRow}><Card style={styles.statCard}><Text style={styles.statNumber}>{money(monthlyCollected/100)}</Text><Text style={styles.statLabel}>This month collected</Text></Card><Card style={styles.statCard}><Text style={styles.statNumber}>{money(pending/100)}</Text><Text style={styles.statLabel}>Pending fees</Text></Card></View>
      <View style={styles.statsRow}><Card style={styles.statCard}><Text style={styles.statNumber}>{bookings.length}</Text><Text style={styles.statLabel}>Total bookings</Text></Card><Card style={styles.statCard}><Text style={styles.statNumber}>{money(collected/100)}</Text><Text style={styles.statLabel}>Total collections</Text></Card></View>{financialNotice()}
      <Heading>Upcoming appointments</Heading>
      {bookings.slice(0,5).map(b => <Card key={b.id}>
        <Text style={styles.itemTitle}>{b.customers?.name || 'Customer'} · {b.services?.name || 'Service'}</Text>
        <Text style={styles.itemMeta}>{b.appointment_date} at {b.appointment_time} · {b.status}</Text>{b.status==='Booked'&&<Button title="Edit booking" secondary disabled={actionBusy||!totalsValid||!!loadErrors.customers||!!loadErrors.services} onPress={()=>editBooking(b)}/>}
      </Card>)}
      {!bookings.length && !loadErrors.appointments && <Text style={styles.empty}>No appointments yet. Add your first booking.</Text>}
    </>;
  }

  function renderCustomers() {
    return <>
      <Heading>Add customer</Heading>
      <Card>
        <Field label="Customer name" value={name} onChangeText={setName} placeholder="Enter customer name" />
        <Field label="Mobile number" value={phone} onChangeText={setPhone} placeholder="Enter mobile number" keyboardType="phone-pad" />
        <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked:consent}} onPress={()=>setConsent(!consent)}><Text style={styles.itemMeta}>{consent?"☑":"☐"} Customer agrees to WhatsApp booking and payment messages</Text></TouchableOpacity><Button title="Save customer" onPress={addCustomer} />
      </Card>
      <Heading>Customer list ({customers.length})</Heading>
      {customers.map(c => <Card key={c.id}>
        <View style={styles.itemRow}>
          <View style={{flex:1}}><Text style={styles.itemTitle}>{c.name}</Text><Text style={styles.itemMeta}>{c.phone || 'No phone number'}</Text></View>
          <TouchableOpacity disabled={actionBusy||!!loadErrors.customers} onPress={()=>editCustomer(c)}><Text style={styles.price}>Edit</Text></TouchableOpacity><TouchableOpacity disabled={actionBusy} onPress={()=>changeConsent(c)}><Text style={styles.itemMeta}>{c.whatsapp_consent?"WhatsApp consent: Yes":"WhatsApp consent: No"}</Text></TouchableOpacity><TouchableOpacity onPress={() => deleteCustomer(c.id)}><Text style={styles.deleteText}>Delete</Text></TouchableOpacity>
        </View>
      </Card>)}
      {!customers.length && !loadErrors.customers && <Text style={styles.empty}>No customers added yet.</Text>}
    </>;
  }

  function renderServices() {
    return <>
      <Heading>Add service</Heading>
      <Card>
        <Field label="Service name" value={serviceName} onChangeText={setServiceName} placeholder="e.g. Facial" />
        <Field label="Price (₹)" value={price} onChangeText={setPrice} placeholder="e.g. 500" keyboardType="numeric" />
        <Button title="Save service" onPress={addService} />
      </Card>
      <Heading>Available services ({services.length})</Heading>
      {services.map(s => <Card key={s.id}><View style={styles.itemRow}>
        <Text style={[styles.itemTitle,{flex:1}]}>{s.name}</Text><Text style={styles.price}>₹{s.price}</Text><TouchableOpacity disabled={actionBusy||!!loadErrors.services} onPress={()=>editService(s)}><Text style={styles.price}>Edit</Text></TouchableOpacity><TouchableOpacity disabled={actionBusy} onPress={()=>deleteRecord('service',s.id)}><Text style={styles.deleteText}>Delete</Text></TouchableOpacity>
      </View></Card>)}
      {!services.length && !loadErrors.services && <Text style={styles.empty}>Add your parlour services and prices.</Text>}
    </>;
  }

  function renderBookings() {
    return <>
      <Heading>New appointment</Heading>
      <Card>
        <Text style={styles.label}>Choose customer</Text>
        {!customers.length && <Text style={styles.itemMeta}>{loadErrors.customers ? 'Customer data unavailable. Retry loading.' : 'Add a customer in the Customers tab first.'}</Text>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.choiceScroll}>
          {customers.map(c => <TouchableOpacity key={c.id} onPress={() => setCustomerId(c.id)} style={[styles.choice, customerId===c.id && styles.choiceActive]}><Text style={[styles.choiceText, customerId===c.id && styles.choiceTextActive]}>{c.name}</Text></TouchableOpacity>)}
        </ScrollView>
        <Text style={styles.label}>Choose service</Text>
        {!services.length && <Text style={styles.itemMeta}>{loadErrors.services ? 'Service data unavailable. Retry loading.' : 'Add a service in the Services tab first.'}</Text>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.choiceScroll}>
          {services.map(s => <TouchableOpacity key={s.id} onPress={() => setServiceId(s.id)} style={[styles.choice, serviceId===s.id && styles.choiceActive]}><Text style={[styles.choiceText, serviceId===s.id && styles.choiceTextActive]}>{s.name} · ₹{s.price}</Text></TouchableOpacity>)}
        </ScrollView>
        <Field label="Date (YYYY-MM-DD)" value={bookingDate} onChangeText={setBookingDate} placeholder="2026-12-02" />
        <Field label="Time (HH:MM)" value={bookingTime} onChangeText={setBookingTime} placeholder="10:00" />
        <Field label="Notes (optional)" value={note} onChangeText={setNote} placeholder="Any special request" />
        <Text style={styles.itemTitle}>Booking amount: {serviceId && services.find(s=>s.id===serviceId)?.price != null ? money(services.find(s=>s.id===serviceId).price) : "Select service"}</Text>
        <Button title="Book appointment" onPress={addBooking} disabled={actionBusy} />
      </Card>
      <Heading>All appointments</Heading>
      {bookings.map(b => <Card key={b.id}>
        <Text style={styles.itemTitle}>{b.customers?.name || 'Customer'} · {b.services?.name || 'Service'}</Text>
        <Text style={styles.itemMeta}>{b.appointment_date} · {b.appointment_time} · {b.status}</Text>
        <Text style={styles.itemMeta}>Booked amount: {b.booked_amount==null?'Not reconciled':money(b.booked_amount)}</Text>
        {b.status==='Booked'&&<Button title="Edit booking" secondary disabled={actionBusy||!totalsValid||!!loadErrors.customers||!!loadErrors.services} onPress={()=>editBooking(b)}/>}
        {b.booked_amount==null&&b.status!=='Cancelled'&&<Button title="Set verified booking amount" secondary disabled={actionBusy} onPress={()=>startPriceFix(b)}/>}
        {b.status==='Booked'&&<Button title="Send WhatsApp confirmation" disabled={actionBusy||!!loadErrors.appointments} onPress={()=>shareBooking(b)}/>}
        {b.status==='Booked'&&<Button title="Mark completed" disabled={actionBusy} onPress={()=>completeBooking(b)}/>}<Button title="Delete booking" secondary disabled={actionBusy} onPress={()=>deleteRecord('booking',b.id)}/>
      </Card>)}
      {!bookings.length && !loadErrors.appointments && <Text style={styles.empty}>No bookings yet.</Text>}
    </>;
  }

  return <SafeAreaView style={styles.safe}>
    <StatusBar style="dark" />
    <View style={styles.header}>
      <View style={styles.navBrand}><Image source={require('./assets/brand-logo.png')} style={styles.navLogo} accessibilityLabel="Devibala Makeover logo"/><View style={{flex:1}}><Text style={styles.navBrandText}>DEVIBALA MAKEOVER</Text><Text style={styles.brandSub}>BEAUTY PARLOUR</Text></View></View>
      <View style={{flexDirection:'row',gap:12,alignItems:'center'}}><TouchableOpacity onPress={loadData} style={styles.refresh}><Text style={styles.refreshText}>↻</Text></TouchableOpacity><TouchableOpacity onPress={async()=>{const {error}=await supabase.auth.signOut();if(error)notify('Logout failed',error.message);}}><Text style={styles.deleteText}>Logout</Text></TouchableOpacity></View>
    </View>
    {!isSupabaseConfigured && <View style={styles.setupNotice}><Text style={styles.setupText}>Demo setup: add Supabase credentials in .env and run the SQL in supabase_schema.sql.</Text></View>}
    {tab !== 'Products' && Object.keys(loadErrors).length > 0 && <View style={styles.setupNotice}>
      <Text accessibilityRole="alert" style={styles.deleteText}>Some database records could not be loaded. Previously loaded records may be outdated.</Text>
      {Object.entries(loadErrors).map(([table, message]) => <Text key={table} style={styles.setupText}>{table}: {message}</Text>)}
      <Button title="Retry loading data" onPress={loadData} disabled={loading}/>
    </View>}
    {tab==='Products' ? <ProductCatalogue userId={userId}/> : loading ? <ActivityIndicator color={COLORS.primary} style={{marginTop:40}} /> :
      <ScrollView style={styles.mainScroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {tab==='Home' ? renderHome() : tab==='Customers' ? renderCustomers() : tab==='Services' ? renderServices() : tab==='Payments' ? renderPayments() : tab==='Reports' ? renderReports() : renderBookings()}
      </ScrollView>}
    {renderEdit()}
    <Modal visible={!!bookingPopup} transparent animationType="fade" onRequestClose={()=>setBookingPopup(null)}>
      <View style={styles.popupBackdrop}><View style={styles.popupCard}>
        <Text style={styles.popupTitle}>Booking successful!</Text>
        <Text style={styles.itemMeta}>{bookingPopup?.services?.name || 'Service'} · {bookingPopup?.appointment_date} · {String(bookingPopup?.appointment_time||'').slice(0,5)}</Text>
        <Text style={styles.statNumber}>{bookingPopup ? money(bookingPopup.booked_amount) : ''}</Text>
        <Text style={styles.itemMeta}>Status: Booked. Your appointment is saved.</Text>
        <Button title="Send WhatsApp confirmation" onPress={()=>{if(bookingPopup)shareBooking(bookingPopup);}}/>
        <Text style={styles.itemMeta}>WhatsApp opens with the message. Press Send there.</Text>
        <Button title="OK" secondary onPress={()=>setBookingPopup(null)}/>
      </View></View>
    </Modal>
    <Modal visible={!!priceFix} transparent animationType="fade" onRequestClose={()=>{if(!actionBusy)setPriceFix(null);}}>
      <View style={styles.popupBackdrop}><View style={styles.popupCard}>
        <Text style={styles.popupTitle}>Verify booking amount</Text>
        <Text style={styles.itemMeta}>{priceFix?.services?.name} · {priceFix?.appointment_date}. Enter the original agreed price, not an estimate.</Text>
        <Field label="Booking amount (₹)" value={verifiedPrice} onChangeText={setVerifiedPrice} keyboardType="decimal-pad"/>
        <Button title="Save amount" onPress={saveVerifiedPrice} disabled={actionBusy}/>
        <Button title="Cancel" secondary onPress={()=>setPriceFix(null)} disabled={actionBusy}/>
      </View></View>
    </Modal>
    <View style={styles.nav}>
      {tabs.map(t => <TouchableOpacity key={t} onPress={() => handleTabChange(t)} style={styles.navItem}>
        <Text style={[styles.navText, tab===t && styles.navTextActive]}>{t}</Text>
        {tab===t && <View style={styles.navDot} />}
      </TouchableOpacity>)}
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  popupBackdrop:{flex:1,backgroundColor:"rgba(0,0,0,0.45)",justifyContent:"center",alignItems:"center",padding:20},
  popupCard:{backgroundColor:COLORS.white,borderRadius:18,padding:20,width:"100%",maxWidth:370,gap:8},
  popupTitle:{fontSize:20,fontWeight:"800",color:COLORS.dark},
  safe:{flex:1,backgroundColor:COLORS.bg,paddingTop:Platform.OS==='android'?25:0},
  installWrap:{width:'100%',marginTop:12},
  loginLogo:{width:100,height:100,borderRadius:18,alignSelf:'center',marginBottom:16},
  navBrand:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:8,marginRight:8},navLogo:{width:44,height:44,borderRadius:9},navBrandText:{fontSize:16,fontWeight:'800',color:COLORS.dark},
  installButton:{minHeight:48,width:'100%',borderWidth:1,borderColor:COLORS.primary,borderRadius:8,backgroundColor:COLORS.bg,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10},
  installIcon:{fontSize:22,lineHeight:24,fontWeight:'700',color:COLORS.dark},
  installText:{fontSize:16,fontWeight:'700',color:COLORS.dark},
  header:{paddingHorizontal:20,paddingVertical:16,backgroundColor:COLORS.white,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomWidth:1,borderColor:COLORS.border},
  brand:{fontSize:22,fontWeight:'800',color:COLORS.dark}, brandSub:{fontSize:9,letterSpacing:2,color:COLORS.primary,fontWeight:'700',marginTop:2},
  refresh:{width:38,height:38,borderRadius:19,backgroundColor:COLORS.bg,alignItems:'center',justifyContent:'center'},refreshText:{fontSize:25,color:COLORS.primary},
  setupNotice:{backgroundColor:'#FFF0D9',padding:10,margin:12,borderRadius:10},setupText:{color:'#81551B',fontSize:12},
  mainScroll:{flex:1,minHeight:0},content:{flexGrow:1,padding:16,paddingBottom:40,width:'100%',maxWidth:850,alignSelf:'center'},welcome:{fontSize:24,fontWeight:'800',color:COLORS.dark},subheading:{color:COLORS.muted,marginTop:4,marginBottom:18},
  statsRow:{flexDirection:'row',gap:10,marginBottom:10},card:{backgroundColor:COLORS.white,borderRadius:15,padding:15,marginBottom:16,width:"100%",flexShrink:0,borderWidth:1,borderColor:COLORS.border},statCard:{flexBasis:0,flexGrow:1,flexShrink:1,width:"auto",minWidth:0},
  statNumber:{fontSize:24,fontWeight:'800',color:COLORS.primary},statLabel:{fontSize:12,color:COLORS.muted,marginTop:4},
  heading:{fontSize:17,fontWeight:'800',color:COLORS.dark,marginTop:20,marginBottom:12,flexShrink:0},fieldWrap:{width:"100%",marginBottom:16,flexShrink:0},label:{fontSize:12,fontWeight:'700',color:COLORS.dark,marginBottom:6},
  input:{backgroundColor:'#FFFAFB',borderWidth:1,borderColor:COLORS.border,borderRadius:10,paddingHorizontal:12,paddingVertical:12,color:COLORS.dark,fontSize:14,minHeight:46,width:"100%",flexShrink:0},
  button:{backgroundColor:COLORS.primary,padding:14,borderRadius:11,alignItems:'center',justifyContent:"center",marginTop:8,minHeight:46,flexShrink:0},buttonText:{color:COLORS.white,fontWeight:'800'},secondaryButton:{backgroundColor:COLORS.white,borderWidth:1,borderColor:COLORS.primary},secondaryButtonText:{color:COLORS.primary},
  itemRow:{flexDirection:'row',flexWrap:'wrap',gap:12,justifyContent:'space-between',alignItems:'center'},itemTitle:{fontSize:14,fontWeight:'700',color:COLORS.dark},itemMeta:{fontSize:12,color:COLORS.muted,marginTop:5},price:{fontWeight:'800',color:COLORS.primary},
  deleteText:{color:'#C33D55',fontWeight:'700',fontSize:12},empty:{color:COLORS.muted,textAlign:'center',padding:18,fontSize:13},
  nav:{flexWrap:'wrap',flexDirection:'row',backgroundColor:COLORS.white,borderTopWidth:1,borderColor:COLORS.border,paddingTop:10,paddingBottom:Platform.OS==='ios'?20:10,justifyContent:'space-around'},
  navItem:{alignItems:'center',flexGrow:1,minWidth:75,paddingVertical:6},navText:{fontSize:12,color:COLORS.muted,fontWeight:'600'},navTextActive:{color:COLORS.primary,fontWeight:'800'},navDot:{width:5,height:5,borderRadius:3,backgroundColor:COLORS.primary,marginTop:5},
  choiceScroll:{marginBottom:12,flexGrow:0,flexShrink:0},choice:{paddingHorizontal:12,paddingVertical:9,borderWidth:1,borderColor:COLORS.border,borderRadius:20,marginRight:8,backgroundColor:'#FFFAFB'},choiceActive:{backgroundColor:COLORS.primary,borderColor:COLORS.primary},choiceText:{fontSize:12,color:COLORS.dark},choiceTextActive:{color:COLORS.white,fontWeight:'700'}
});
