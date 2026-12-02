import React, { useEffect, useState } from 'react';
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity,
  ScrollView, StyleSheet, Alert, ActivityIndicator, Platform
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { supabase, isSupabaseConfigured } from './lib/supabase';

const COLORS = {
  primary: '#D94F79', dark: '#63263D', bg: '#FFF5F7',
  white: '#FFFFFF', muted: '#8B7480', border: '#F1DCE3',
  green: '#21865B'
};
const tabs = ['Home', 'Customers', 'Services', 'Bookings'];

export default function App() {
  const [tab, setTab] = useState('Home');
  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [price, setPrice] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [bookingDate, setBookingDate] = useState(new Date().toISOString().slice(0,10));
  const [bookingTime, setBookingTime] = useState('10:00');
  const [note, setNote] = useState('');

  useEffect(() => { if (isSupabaseConfigured) loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [c, s, b] = await Promise.all([
        supabase.from('customers').select('*').order('created_at', { ascending: false }),
        supabase.from('services').select('*').order('name'),
        supabase.from('appointments').select('*, customers(name), services(name, price)').order('appointment_date', { ascending: true })
      ]);
      if (c.error) throw c.error;
      if (s.error) throw s.error;
      if (b.error) throw b.error;
      setCustomers(c.data || []); setServices(s.data || []); setBookings(b.data || []);
    } catch (e) {
      Alert.alert('Could not load data', e.message || 'Check your Supabase setup.');
    } finally { setLoading(false); }
  }

  async function addCustomer() {
    if (!name.trim()) return Alert.alert('Required', 'Enter customer name.');
    if (!isSupabaseConfigured) return Alert.alert('Setup required', 'Add your Supabase URL and key in the .env file.');
    const { error } = await supabase.from('customers').insert({ name: name.trim(), phone: phone.trim() });
    if (error) return Alert.alert('Error', error.message);
    setName(''); setPhone(''); loadData();
  }

  async function addService() {
    if (!serviceName.trim() || !price.trim()) return Alert.alert('Required', 'Enter service name and price.');
    if (!isSupabaseConfigured) return Alert.alert('Setup required', 'Configure Supabase in .env first.');
    const { error } = await supabase.from('services').insert({ name: serviceName.trim(), price: Number(price) });
    if (error) return Alert.alert('Error', error.message);
    setServiceName(''); setPrice(''); loadData();
  }

  async function addBooking() {
    if (!customerId || !serviceId) return Alert.alert('Required', 'Select a customer and service.');
    if (!isSupabaseConfigured) return Alert.alert('Setup required', 'Configure Supabase in .env first.');
    const { error } = await supabase.from('appointments').insert({
      customer_id: customerId, service_id: serviceId,
      appointment_date: bookingDate, appointment_time: bookingTime,
      notes: note.trim(), status: 'Booked'
    });
    if (error) return Alert.alert('Error', error.message);
    setNote(''); loadData();
  }

  async function deleteCustomer(id) {
    Alert.alert('Delete customer?', 'This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        const { error } = await supabase.from('customers').delete().eq('id', id);
        if (error) Alert.alert('Error', error.message); else loadData();
      }}
    ]);
  }

  const today = new Date().toISOString().slice(0,10);
  const todayBookings = bookings.filter(x => x.appointment_date === today).length;
  const revenue = bookings.filter(x => x.status === 'Completed').reduce((sum, x) => sum + Number(x.services?.price || 0), 0);

  function Field({label, value, onChangeText, placeholder, keyboardType}) {
    return <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder}
        keyboardType={keyboardType || 'default'} style={styles.input} placeholderTextColor="#B9A6AE" />
    </View>;
  }
  function Button({title, onPress, secondary}) {
    return <TouchableOpacity style={[styles.button, secondary && styles.secondaryButton]} onPress={onPress}>
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text>
    </TouchableOpacity>;
  }
  function Card({children}) { return <View style={styles.card}>{children}</View>; }
  function Heading({children}) { return <Text style={styles.heading}>{children}</Text>; }

  function renderHome() {
    return <>
      <Text style={styles.welcome}>Welcome back 👋</Text>
      <Text style={styles.subheading}>Your parlour at a glance</Text>
      <View style={styles.statsRow}>
        <Card><Text style={styles.statNumber}>{customers.length}</Text><Text style={styles.statLabel}>Customers</Text></Card>
        <Card><Text style={styles.statNumber}>{todayBookings}</Text><Text style={styles.statLabel}>Today's bookings</Text></Card>
      </View>
      <View style={styles.statsRow}>
        <Card><Text style={styles.statNumber}>{services.length}</Text><Text style={styles.statLabel}>Services</Text></Card>
        <Card><Text style={styles.statNumber}>₹{revenue}</Text><Text style={styles.statLabel}>Completed revenue</Text></Card>
      </View>
      <Heading>Upcoming appointments</Heading>
      {bookings.slice(0,5).map(b => <Card key={b.id}>
        <Text style={styles.itemTitle}>{b.customers?.name || 'Customer'} · {b.services?.name || 'Service'}</Text>
        <Text style={styles.itemMeta}>{b.appointment_date} at {b.appointment_time} · {b.status}</Text>
      </Card>)}
      {!bookings.length && <Text style={styles.empty}>No appointments yet. Add your first booking.</Text>}
    </>;
  }

  function renderCustomers() {
    return <>
      <Heading>Add customer</Heading>
      <Card>
        <Field label="Customer name" value={name} onChangeText={setName} placeholder="Enter customer name" />
        <Field label="Mobile number" value={phone} onChangeText={setPhone} placeholder="Enter mobile number" keyboardType="phone-pad" />
        <Button title="Save customer" onPress={addCustomer} />
      </Card>
      <Heading>Customer list ({customers.length})</Heading>
      {customers.map(c => <Card key={c.id}>
        <View style={styles.itemRow}>
          <View style={{flex:1}}><Text style={styles.itemTitle}>{c.name}</Text><Text style={styles.itemMeta}>{c.phone || 'No phone number'}</Text></View>
          <TouchableOpacity onPress={() => deleteCustomer(c.id)}><Text style={styles.deleteText}>Delete</Text></TouchableOpacity>
        </View>
      </Card>)}
      {!customers.length && <Text style={styles.empty}>No customers added yet.</Text>}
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
        <Text style={styles.itemTitle}>{s.name}</Text><Text style={styles.price}>₹{s.price}</Text>
      </View></Card>)}
      {!services.length && <Text style={styles.empty}>Add your parlour services and prices.</Text>}
    </>;
  }

  function renderBookings() {
    return <>
      <Heading>New appointment</Heading>
      <Card>
        <Text style={styles.label}>Choose customer</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.choiceScroll}>
          {customers.map(c => <TouchableOpacity key={c.id} onPress={() => setCustomerId(c.id)} style={[styles.choice, customerId===c.id && styles.choiceActive]}><Text style={[styles.choiceText, customerId===c.id && styles.choiceTextActive]}>{c.name}</Text></TouchableOpacity>)}
        </ScrollView>
        <Text style={styles.label}>Choose service</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.choiceScroll}>
          {services.map(s => <TouchableOpacity key={s.id} onPress={() => setServiceId(s.id)} style={[styles.choice, serviceId===s.id && styles.choiceActive]}><Text style={[styles.choiceText, serviceId===s.id && styles.choiceTextActive]}>{s.name} · ₹{s.price}</Text></TouchableOpacity>)}
        </ScrollView>
        <Field label="Date (YYYY-MM-DD)" value={bookingDate} onChangeText={setBookingDate} placeholder="2026-12-02" />
        <Field label="Time (HH:MM)" value={bookingTime} onChangeText={setBookingTime} placeholder="10:00" />
        <Field label="Notes (optional)" value={note} onChangeText={setNote} placeholder="Any special request" />
        <Button title="Book appointment" onPress={addBooking} />
      </Card>
      <Heading>All appointments</Heading>
      {bookings.map(b => <Card key={b.id}>
        <Text style={styles.itemTitle}>{b.customers?.name || 'Customer'} · {b.services?.name || 'Service'}</Text>
        <Text style={styles.itemMeta}>{b.appointment_date} · {b.appointment_time} · {b.status}</Text>
      </Card>)}
      {!bookings.length && <Text style={styles.empty}>No bookings yet.</Text>}
    </>;
  }

  return <SafeAreaView style={styles.safe}>
    <StatusBar style="dark" />
    <View style={styles.header}>
      <View><Text style={styles.brand}>Blush & Bloom</Text><Text style={styles.brandSub}>BEAUTY PARLOUR</Text></View>
      <TouchableOpacity onPress={loadData} style={styles.refresh}><Text style={styles.refreshText}>↻</Text></TouchableOpacity>
    </View>
    {!isSupabaseConfigured && <View style={styles.setupNotice}><Text style={styles.setupText}>Demo setup: add Supabase credentials in .env and run the SQL in supabase_schema.sql.</Text></View>}
    {loading ? <ActivityIndicator color={COLORS.primary} style={{marginTop:40}} /> :
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {tab==='Home' ? renderHome() : tab==='Customers' ? renderCustomers() : tab==='Services' ? renderServices() : renderBookings()}
      </ScrollView>}
    <View style={styles.nav}>
      {tabs.map(t => <TouchableOpacity key={t} onPress={() => setTab(t)} style={styles.navItem}>
        <Text style={[styles.navText, tab===t && styles.navTextActive]}>{t}</Text>
        {tab===t && <View style={styles.navDot} />}
      </TouchableOpacity>)}
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:COLORS.bg,paddingTop:Platform.OS==='android'?25:0},
  header:{paddingHorizontal:20,paddingVertical:16,backgroundColor:COLORS.white,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomWidth:1,borderColor:COLORS.border},
  brand:{fontSize:22,fontWeight:'800',color:COLORS.dark}, brandSub:{fontSize:9,letterSpacing:2,color:COLORS.primary,fontWeight:'700',marginTop:2},
  refresh:{width:38,height:38,borderRadius:19,backgroundColor:COLORS.bg,alignItems:'center',justifyContent:'center'},refreshText:{fontSize:25,color:COLORS.primary},
  setupNotice:{backgroundColor:'#FFF0D9',padding:10,margin:12,borderRadius:10},setupText:{color:'#81551B',fontSize:12},
  content:{padding:16,paddingBottom:28},welcome:{fontSize:24,fontWeight:'800',color:COLORS.dark},subheading:{color:COLORS.muted,marginTop:4,marginBottom:18},
  statsRow:{flexDirection:'row',gap:10,marginBottom:10},card:{backgroundColor:COLORS.white,borderRadius:15,padding:15,marginBottom:10,flex:1,borderWidth:1,borderColor:COLORS.border},
  statNumber:{fontSize:24,fontWeight:'800',color:COLORS.primary},statLabel:{fontSize:12,color:COLORS.muted,marginTop:4},
  heading:{fontSize:17,fontWeight:'800',color:COLORS.dark,marginTop:14,marginBottom:10},fieldWrap:{marginBottom:12},label:{fontSize:12,fontWeight:'700',color:COLORS.dark,marginBottom:6},
  input:{backgroundColor:'#FFFAFB',borderWidth:1,borderColor:COLORS.border,borderRadius:10,paddingHorizontal:12,paddingVertical:12,color:COLORS.dark,fontSize:14},
  button:{backgroundColor:COLORS.primary,padding:14,borderRadius:11,alignItems:'center',marginTop:4},buttonText:{color:COLORS.white,fontWeight:'800'},
  itemRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},itemTitle:{fontSize:14,fontWeight:'700',color:COLORS.dark},itemMeta:{fontSize:12,color:COLORS.muted,marginTop:5},price:{fontWeight:'800',color:COLORS.primary},
  deleteText:{color:'#C33D55',fontWeight:'700',fontSize:12},empty:{color:COLORS.muted,textAlign:'center',padding:18,fontSize:13},
  nav:{flexDirection:'row',backgroundColor:COLORS.white,borderTopWidth:1,borderColor:COLORS.border,paddingTop:10,paddingBottom:Platform.OS==='ios'?20:10,justifyContent:'space-around'},
  navItem:{alignItems:'center',flex:1},navText:{fontSize:12,color:COLORS.muted,fontWeight:'600'},navTextActive:{color:COLORS.primary,fontWeight:'800'},navDot:{width:5,height:5,borderRadius:3,backgroundColor:COLORS.primary,marginTop:5},
  choiceScroll:{marginBottom:12},choice:{paddingHorizontal:12,paddingVertical:9,borderWidth:1,borderColor:COLORS.border,borderRadius:20,marginRight:8,backgroundColor:'#FFFAFB'},choiceActive:{backgroundColor:COLORS.primary,borderColor:COLORS.primary},choiceText:{fontSize:12,color:COLORS.dark},choiceTextActive:{color:COLORS.white,fontWeight:'700'}
});
