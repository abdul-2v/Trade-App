import TradarMark from './TradarMark';
import {SafeAreaView} from 'react-native-safe-area-context';
import {PhoneKeyboardFrame,usePhoneViewport} from './PhoneLayout';
import {authLayout} from './lib/phoneLayout.mjs';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase } from './lib/supabase';
import { theme } from './theme';
import { MotionPressable, FadeSlideIn } from './Motion';
import { Eye, EyeOff, ArrowRight, ArrowLeft, UserRound, Wrench, Users, Check, ShieldCheck, Mail, ChevronDown } from 'lucide-react-native';

type AccountType = 'customer' | 'tradesperson' | 'crew';
type AuthMode = 'signin' | 'signup' | 'verify';

const trades = ['Plumber', 'Electrician', 'Builder', 'Heating', 'Locksmith', 'Carpenter', 'Roofer', 'Multi-trade', 'Mechanic', 'Engineer', 'Gas Engineer', 'Handyman', 'Painter & Decorator', 'Plasterer', 'Tiler', 'Bricklayer', 'Landscaper', 'Groundworker', 'Glazier', 'Flooring Fitter', 'Drainage Engineer', 'HVAC Engineer', 'Welder', 'Joiner', 'Appliance Repair', 'Other'];

const normaliseUkMobile = (value: string) => {
  // Convert whole-number formats at submission, never invent digits on typing.
  // In particular, "44..." must not be silently converted to "07..."
  // before the user has finished entering their phone number.
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('0044')) return '0' + digits.slice(4);
  if (digits.startsWith('44')) return '0' + digits.slice(2);
  if (/^7\d{9}$/.test(digits)) return '0' + digits;
  return digits;
};

export default function AuthScreen({ onForgotPassword,initialMode='signup' }: { onForgotPassword?: (email: string) => void; initialMode?: 'signin'|'signup' }) {
  const layout=authLayout(usePhoneViewport());
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const activeMode = useRef<AuthMode>(initialMode);
  const [signupStep,setSignupStep]=useState(0);
  const scroll=useRef<ScrollViewInstance>(null);
  const moveStep=(next:number)=>{setSignupStep(next);scroll.current?.scrollTo({y:0,animated:false});};
  const showMode = (next:AuthMode) => {
    activeMode.current = next;
    setMode(next);
    if(next==='signup')moveStep(0);
  };
  const [accountType, setAccountType] = useState<AccountType>('customer');
  const [crewAdultConfirmed,setCrewAdultConfirmed]=useState(false);
  const [primaryTrade, setPrimaryTrade] = useState('Plumber');
  const [tradePickerOpen,setTradePickerOpen]=useState(false);
  const [secondaryTrades,setSecondaryTrades]=useState<string[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('07');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false); // Pilot understanding, not a substitute for final legal policies
  const [loading, setLoading] = useState(false);
  // A rendered disabled button alone cannot block two taps in the same frame.
  const authRequestInFlight = useRef(false);
  const beginAuthRequest = () => {
    if (authRequestInFlight.current) return false;
    authRequestInFlight.current = true;
    setLoading(true);
    return true;
  };
  const finishAuthRequest = () => {
    authRequestInFlight.current = false;
    setLoading(false);
  };
  const [pendingEmail, setPendingEmail] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const resendTimerRef=useRef<ReturnType<typeof setInterval>|null>(null);
  useEffect(()=>()=>{if(resendTimerRef.current)clearInterval(resendTimerRef.current);},[]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const passwordChecks = useMemo(
    () => ({
      length: password.length >= 12 && password.length <= 128,
      letter: /[A-Za-z]/.test(password),
      number: /\d/.test(password),
    }),
    [password]
  );

  const startResendCooldown = () => {
    if(resendTimerRef.current)clearInterval(resendTimerRef.current);
    setResendSeconds(60);
    resendTimerRef.current=setInterval(()=>{
      setResendSeconds(current=>{
        if(current<=1){
          if(resendTimerRef.current)clearInterval(resendTimerRef.current);
          resendTimerRef.current=null;
          return 0;
        }
        return current-1;
      });
    },1000);
  };

  const nextRegistrationStep=()=>{
    if(authRequestInFlight.current||activeMode.current!=='signup')return;
    if(signupStep===0){
      if(accountType==='crew'&&!crewAdultConfirmed){Alert.alert('Age confirmation required','Crew is currently available to people aged 18 or over.');return;}
      if(accountType==='tradesperson'&&primaryTrade==='Multi-trade'&&secondaryTrades.length<2){Alert.alert('Choose your trades','Select at least two trades you offer.');return;}
    }
    if(signupStep===1){
      if(!firstName.trim()||!lastName.trim()){Alert.alert('Enter your name','Please enter your first and last name.');return;}
      if(!/^07\d{9}$/.test(normaliseUkMobile(phone))){Alert.alert('Check your mobile number','Enter a valid UK mobile number beginning with 07.');return;}
      if(!/^\S+@\S+\.\S+$/.test(email.trim())){Alert.alert('Check your email','Enter a valid email address.');return;}
    }
    moveStep(Math.min(2,signupStep+1));
  };

  const signUp = async () => {
    if (authRequestInFlight.current || activeMode.current !== 'signup' || signupStep!==2) return;
    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = normaliseUkMobile(phone);

    if (!cleanFirst || !cleanLast) {
      Alert.alert('Enter your name', 'Please enter your first and last name.');
      return;
    }

    if (!/^07\d{9}$/.test(cleanPhone)) {
      Alert.alert('Check your mobile number', 'Enter a valid UK mobile number beginning with 07.');
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      Alert.alert('Check your email', 'Enter a valid email address.');
      return;
    }

    if (!passwordChecks.length || !passwordChecks.letter || !passwordChecks.number) {
      Alert.alert('Make your password stronger', 'Use 12–128 characters with a letter and a number.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Enter the same password in both password fields.');
      return;
    }

    if (accountType === 'crew' && !crewAdultConfirmed) {
      Alert.alert('Age confirmation required','Crew is currently available to people aged 18 or over.');
      return;
    }

    if (!acceptedTerms) {
      Alert.alert('Please confirm', 'A request does not guarantee an available trade or confirm a booking.');
      return;
    }

    if (!beginAuthRequest()) return;
    try {
      if(accountType==='tradesperson'&&primaryTrade==='Multi-trade'&&secondaryTrades.length<2)throw new Error('Select at least two trades you offer.');
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            first_name: cleanFirst,
            last_name: cleanLast,
            phone: cleanPhone,
            account_type: accountType,
            primary_trade: accountType === 'tradesperson' ? primaryTrade : null,
            secondary_trades: accountType==='tradesperson'&&primaryTrade==='Multi-trade'?secondaryTrades:[],
          },
        },
      });
      if (error) throw error;
      if (!data.session) {
        setPendingEmail(cleanEmail);
        // Preserve the exact credential sent, even if a queued input event
        // arrived before the disabled fields were rendered.
        setPassword(password);
        setConfirmPassword('');
        setShowPassword(false);
        setShowConfirm(false);
        showMode('verify');
        startResendCooldown();
      }
    } catch (error: any) {
      if(/TRADARR_PHONE_IN_USE|database error saving new user|database error creating new user|already registered/i.test(error?.message||'')||error?.code==='phone_exists'||error?.code==='user_already_exists'){
        Alert.alert('Could not create account','Your number or email may already be registered. Sign in to your existing account or reset your password.',[
          {text:'Try again',style:'cancel'},
          {text:'Sign in',onPress:()=>{setPassword('');setConfirmPassword('');setEmail('');showMode('signin');}},
          ...(onForgotPassword?[{text:'Reset password',onPress:()=>onForgotPassword('')}]:[])
        ]);
      }else Alert.alert('Could not create account', error?.message || 'Check your connection and try again.');
    } finally {
      finishAuthRequest();
    }
  };

  const continueAfterVerification = async () => {
    if (activeMode.current !== 'verify' || !pendingEmail) return;
    if (!beginAuthRequest()) return;
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: pendingEmail,
        password,
      });
      if (error) throw error;
    } catch (error: any) {
      const message = String(error?.message || 'Check your connection and try again.');
      const notConfirmed = message.toLowerCase().includes('email not confirmed');
      Alert.alert(notConfirmed ? 'Email not verified yet' : 'Could not sign in',
        notConfirmed
          ? 'Open the verification email, confirm your address, then come back and try again.'
          : message);
    } finally {
      finishAuthRequest();
    }
  };

  const resendVerificationCode = async () => {
    if (activeMode.current !== 'verify' || !pendingEmail || resendSeconds > 0) return;

    if (!beginAuthRequest()) return;
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: pendingEmail,
      });
      if (error) throw error;
      startResendCooldown();
      Alert.alert('Verification email requested', 'A new confirmation link has been requested. Check your inbox and spam folder.');
    } catch (error: any) {
      Alert.alert('Could not resend verification', error?.message || 'Check your connection and try again.');
    } finally {
      finishAuthRequest();
    }
  };

  const signIn = async () => {
    if (authRequestInFlight.current || activeMode.current !== 'signin') return;
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      Alert.alert('Enter your details', 'Enter your email and password.');
      return;
    }

    if (!beginAuthRequest()) return;
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) throw error;
    } catch (error: any) {
      const message = String(error?.message || 'Check your connection and try again.');
      Alert.alert('Could not sign in', message.toLowerCase().includes('email not confirmed')
        ? 'Verify your email before signing in.' : message);
    } finally {
      finishAuthRequest();
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <PhoneKeyboardFrame style={styles.safe}>
        <ScrollView ref={scroll} contentContainerStyle={[styles.page,{paddingHorizontal:layout.padding,maxWidth:layout.maxWidth},
          layout.tight&&{paddingTop:14,paddingBottom:36}]} keyboardShouldPersistTaps="handled">
          <View style={[styles.brandRow,layout.tight&&{marginBottom:24}]}>
            <TradarMark size={47}/>
            <View style={{flexShrink:1,minWidth:0}}>
              <Text style={styles.brand}>Tradar</Text>
              <Text style={styles.brandCaption}>LOCAL HELP. MADE SIMPLE.</Text>
            </View>
          </View>

          {mode==='signup'&&<View style={styles.progress}>
            <View style={styles.progressTop}><Text style={styles.progressLabel}>Create your account</Text><Text style={styles.progressCount}>Step {signupStep+1} of 3</Text></View>
            <View style={styles.progressTrack} accessibilityRole="progressbar" accessibilityValue={{min:0,max:3,now:signupStep+1}}>
              {['Account','Details','Security'].map((label,i)=><View key={label} style={{flex:1,gap:6}}><View style={[styles.progressBar,i<=signupStep&&styles.progressFilled]}/><Text style={[styles.progressName,i===signupStep&&styles.progressNameActive]}>{label}</Text></View>)}
            </View>
          </View>}
          <FadeSlideIn key={mode+':'+signupStep}>
          <Text style={styles.title} accessibilityRole="header">
            {mode === 'signup'
              ? ['How will you use Tradar?','Tell us about yourself','Secure your account'][signupStep]
              : mode === 'verify'
                ? 'Verify your email'
                : 'Welcome back'}
          </Text>

          <Text style={styles.sub}>
            {mode === 'signup'
              ? ['Choose the workspace that suits you.','Use your real contact details to keep your account connected.','Choose a password and review the account information.'][signupStep]
              : mode === 'verify'
                ? `Use the confirmation link for ${pendingEmail}.`
                : 'Sign in to continue to Tradar.'}
          </Text>

          {mode === 'verify' ? (
            <>
              <View style={styles.verifyCard}><View style={styles.roleIcon}><Mail size={24} color={theme.colors.teal}/></View>
                <Text style={styles.verifyCardTitle}>Check your email</Text>
                <Text style={styles.verifyCardText}>
                  Open the verification email for {pendingEmail}, confirm your address, then return to Tradar. Check your spam folder if you can’t see it.
                </Text>
              </View>

              <MotionPressable
                style={[styles.primaryButton, loading && styles.disabled]}
                disabled={loading}
                accessibilityState={{busy:loading,disabled:loading}}
                onPress={continueAfterVerification}
              >
                <Text style={styles.primaryButtonText}>
                  {loading ? 'Checking…' : "I've verified my email"}
                </Text>
                {!loading ? <ArrowRight color="#FFFFFF" size={19} strokeWidth={2.2} /> : null}
              </MotionPressable>

              <MotionPressable
                style={styles.switchButton}
                onPress={resendVerificationCode}
                disabled={loading || resendSeconds > 0}
                accessibilityState={{disabled:loading || resendSeconds > 0}}
              >
                <Text style={[styles.switchText, resendSeconds > 0 && styles.switchTextDisabled]}>
                  {resendSeconds > 0 ? `Resend email in ${resendSeconds}s` : 'Resend verification email'}
                </Text>
              </MotionPressable>

              <MotionPressable
                style={styles.switchButton}
                disabled={loading}
                onPress={() => {
                  if (authRequestInFlight.current || activeMode.current !== 'verify') return;
                  setPendingEmail('');
                  setPassword('');
                  setConfirmPassword('');
                  showMode('signup');
                  moveStep(1);
                }}
              >
                <Text style={styles.switchText}>Use a different email</Text>
              </MotionPressable>
            </>
          ) : mode === 'signup' ? (
            <>
              {signupStep===0&&<>
              <View style={styles.roleList} accessibilityRole="radiogroup">
                {([
                  {value:'customer',title:'Customer',detail:'Find local trades and manage your home jobs.',Icon:UserRound},
                  {value:'tradesperson',title:'Tradesperson',detail:'Find work, manage bookings and run your business.',Icon:Wrench},
                  {value:'crew',title:'Crew',detail:'Find work as a helper, mate or apprentice.',Icon:Users},
                ] as const).map(({value,title,detail,Icon})=>{
                  const selected=accountType===value;
                  return <MotionPressable key={value} style={[styles.roleCard,selected&&styles.roleSelected]} disabled={loading}
                    accessibilityRole="radio" accessibilityState={{checked:selected,disabled:loading}} onPress={()=>setAccountType(value)}>
                    <View style={[styles.roleIcon,selected&&styles.roleIconSelected]}><Icon size={23} color={selected?'#FFFFFF':theme.colors.teal}/></View>
                    <View style={styles.roleCopy}><Text style={styles.roleTitle}>{title}</Text><Text style={styles.roleDetail}>{detail}</Text></View>
                    <View style={[styles.roleCheck,selected&&styles.roleCheckSelected]}>{selected&&<Check size={15} color="#FFFFFF" strokeWidth={3}/>}</View>
                  </MotionPressable>;
                })}
              </View>
              {accountType === 'crew' ? <>
                <Text style={styles.crewHint}>Looking for work as a helper, mate or apprentice? This account is for finding opportunities and will not create a public tradesperson listing.</Text>
                <MotionPressable style={styles.termsRow} accessibilityRole="checkbox"
                  disabled={loading} accessibilityState={{checked:crewAdultConfirmed,disabled:loading}}
                  onPress={()=>setCrewAdultConfirmed(v=>!v)}>
                  <View style={[styles.checkbox,crewAdultConfirmed&&styles.checkboxActive]}>
                    {crewAdultConfirmed?<Text style={styles.checkboxTick}>✓</Text>:null}
                  </View>
                  <Text style={styles.termsText}>I confirm I am at least 18 years old.</Text>
                </MotionPressable>
              </> : null}

              {accountType === 'tradesperson' ? (
                <>
                  <Text style={styles.label}>Primary trade</Text>
                  <MotionPressable style={styles.tradePicker} disabled={loading} accessibilityRole="button" accessibilityLabel={'Primary trade: '+primaryTrade} accessibilityState={{expanded:tradePickerOpen}} onPress={()=>setTradePickerOpen(v=>!v)}><Text style={styles.roleTitle}>{primaryTrade}</Text><ChevronDown size={20} color={theme.colors.teal}/></MotionPressable>
                  {tradePickerOpen&&<View style={styles.tradeRow}>
                    {trades.map(item => (
                      <MotionPressable
                        key={item}
                        style={[styles.tradeChip, primaryTrade === item && styles.tradeChipActive]}
                        disabled={loading}
                        accessibilityState={{selected:primaryTrade === item,disabled:loading}}
                        onPress={() => {setPrimaryTrade(item);setTradePickerOpen(false);}}
                      >
                        <Text style={[styles.tradeChipText, primaryTrade === item && styles.tradeChipTextActive]}>
                          {item}
                        </Text>
                      </MotionPressable>
                    ))}
                  </View>}
                  {primaryTrade==='Multi-trade'&&<><Text style={styles.label}>Trades offered (choose at least two)</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{trades.filter(item=>item!=='Multi-trade').map(item=><MotionPressable key={item} disabled={loading} accessibilityRole="button" accessibilityState={{selected:secondaryTrades.includes(item)}} style={[styles.tradeChip,secondaryTrades.includes(item)&&styles.tradeChipActive]} onPress={()=>setSecondaryTrades(prev=>prev.includes(item)?prev.filter(value=>value!==item):[...prev,item])}><Text style={[styles.tradeChipText,secondaryTrades.includes(item)&&styles.tradeChipTextActive]}>{item}</Text></MotionPressable>)}</View></>}
                </>
              ) : null}

              </>}
              {signupStep===1&&<>
              <View style={[styles.twoCol,layout.stackFields&&{flexDirection:"column",gap:0}]}>
                <View style={[styles.half,layout.stackFields&&{flex:0}]}>
                  <Text style={styles.label}>First name</Text>
                  <TextInput
                    accessibilityLabel="First name"
                    editable={!loading}
                    value={firstName}
                    onChangeText={setFirstName}
                    style={styles.input}
                    autoCapitalize="words"
                    maxLength={75}
                    textContentType="givenName"
                  />
                </View>
                <View style={[styles.half,layout.stackFields&&{flex:0}]}>
                  <Text style={styles.label}>Last name</Text>
                  <TextInput
                    accessibilityLabel="Last name"
                    editable={!loading}
                    value={lastName}
                    onChangeText={setLastName}
                    style={styles.input}
                    autoCapitalize="words"
                    maxLength={75}
                    textContentType="familyName"
                  />
                </View>
              </View>

              <Text style={styles.label}>Mobile number</Text>
              <TextInput
                accessibilityLabel="Mobile number"
                editable={!loading}
                value={phone}
                onChangeText={setPhone}
                style={styles.input}
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                maxLength={20}
                placeholder="07... or +44 7..."
                placeholderTextColor="#91A19A"
              />
              <Text style={styles.privatePhoneHint}>Your signup phone stays private. You can publish a separate business contact number from your trade profile later.</Text>
              </>}
            </>
          ) : null}

          {mode !== 'verify' ? (
            <>
              {(mode==='signin'||signupStep===1)&&<>
              <Text style={styles.label}>Email</Text>
              <TextInput
                accessibilityLabel="Email"
                editable={!loading}
                value={email}
                onChangeText={setEmail}
                style={styles.input}
                maxLength={250}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
              />

              </>}
              {(mode==='signin'||signupStep===2)&&<>
              {mode==='signup'&&<View style={styles.identity}><ShieldCheck size={20} color={theme.colors.teal}/><View style={{flex:1,minWidth:0}}><Text style={styles.roleTitle}>{firstName.trim()} {lastName.trim()}</Text><Text style={styles.roleDetail}>{email.trim()}</Text></View></View>}
              <Text style={styles.label}>Password</Text>
              <View style={styles.passwordInputWrap}>
                <TextInput
                  accessibilityLabel="Password"
                  editable={!loading}
                  value={password}
                  onChangeText={setPassword}
                  style={styles.passwordInput}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  maxLength={128}
                  textContentType={mode === 'signup' ? 'newPassword' : 'password'}
                />
                <MotionPressable style={styles.eyeButton} accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} onPress={() => setShowPassword(v => !v)}>
                  {showPassword ? <EyeOff color={theme.colors.muted} size={21} strokeWidth={2} /> : <Eye color={theme.colors.muted} size={21} strokeWidth={2} />}
                </MotionPressable>
              </View>

              {mode === 'signin' ? (
                <MotionPressable
                  style={styles.forgotPasswordButton}
                  disabled={loading}
                  onPress={() => {
                    if (!authRequestInFlight.current && activeMode.current === 'signin') onForgotPassword?.(email);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Reset forgotten password"
                >
                  <Text style={styles.forgotPasswordText}>Forgot your password?</Text>
                </MotionPressable>
              ) : null}

              {mode === 'signup' ? (
                <>
                  <View style={styles.passwordRules}>
                    <Text style={[styles.ruleText, passwordChecks.length && styles.ruleDone]}>• 12–128 characters</Text>
                    <Text style={[styles.ruleText, passwordChecks.letter && styles.ruleDone]}>• Includes a letter</Text>
                    <Text style={[styles.ruleText, passwordChecks.number && styles.ruleDone]}>• Includes a number</Text>
                  </View>

                  <Text style={styles.label}>Confirm password</Text>
                  <View style={styles.passwordInputWrap}>
                    <TextInput
                      accessibilityLabel="Confirm password"
                      editable={!loading}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      style={styles.passwordInput}
                      secureTextEntry={!showConfirm}
                      autoCapitalize="none"
                      textContentType="newPassword"
                      maxLength={128}
                    />
                    <MotionPressable style={styles.eyeButton} accessibilityRole="button" accessibilityLabel={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'} onPress={() => setShowConfirm(v => !v)}>
                      {showConfirm ? <EyeOff color={theme.colors.muted} size={21} strokeWidth={2} /> : <Eye color={theme.colors.muted} size={21} strokeWidth={2} />}
                    </MotionPressable>
                  </View>

                  <MotionPressable
                    style={styles.termsRow}
                    disabled={loading}
                    accessibilityRole="checkbox"
                    accessibilityState={{checked:acceptedTerms,disabled:loading}}
                    onPress={() => setAcceptedTerms(value => !value)}
                  >
                    <View style={[styles.checkbox, acceptedTerms && styles.checkboxActive]}>
                      {acceptedTerms ? <Text style={styles.checkboxTick}>✓</Text> : null}
                    </View>
                    <Text style={styles.termsText}>
                      I understand this is a developing marketplace. Trade availability varies, and sending a request is not a confirmed booking.
                    </Text>
                  </MotionPressable>
                </>
              ) : null}

              </>}
              {mode==='signup'&&signupStep>0&&<MotionPressable style={styles.backButton} disabled={loading} accessibilityRole="button" onPress={()=>moveStep(signupStep-1)}><ArrowLeft size={19} color={theme.colors.teal}/><Text style={styles.switchText}>Back</Text></MotionPressable>}
              <MotionPressable
                style={[styles.primaryButton, loading && styles.disabled]}
                disabled={loading}
                accessibilityState={{busy:loading,disabled:loading}}
                onPress={mode === 'signup' ? (signupStep<2?nextRegistrationStep:signUp) : signIn}
              >
                <Text style={styles.primaryButtonText}>
                  {loading ? 'Please wait…' : mode === 'signup' ? (signupStep<2?'Continue':'Create account') : 'Sign in'}
                </Text>
                {!loading ? <ArrowRight color="#FFFFFF" size={19} strokeWidth={2.2} /> : null}
              </MotionPressable>

              <MotionPressable
                style={styles.switchButton}
                disabled={loading}
                onPress={() => {
                  if (authRequestInFlight.current || activeMode.current !== mode) return;
                  showMode(mode === 'signup' ? 'signin' : 'signup');
                  setPassword('');
                  setConfirmPassword('');
                  setShowPassword(false);
                  setShowConfirm(false);
                }}
              >
                <Text style={styles.switchText}>
                  {mode === 'signup' ? 'Already have an account? Sign in' : "Don't have an account? Create one"}
                </Text>
              </MotionPressable>
            </>
          ) : null}
          </FadeSlideIn>
        </ScrollView>
      </PhoneKeyboardFrame>
    </SafeAreaView>
  );
}

const DISPLAY_FONT = theme.font.heading;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.proBackground },
  page: { width:"100%",alignSelf:"center",paddingHorizontal:25,paddingTop:27,paddingBottom:65 },
  brandRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 27, gap: 11 },
  logo: { width:47,height:47,flexShrink:0,borderRadius:15, backgroundColor: theme.colors.coral, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#FFFFFF', fontSize: 23, fontWeight: '800' },
  brand: { color: theme.colors.ink, fontFamily: theme.font.heading, fontSize: 29, fontWeight: '800', letterSpacing: -1.15 },
  brandBlue: { color: theme.colors.coralDark },
  brandCaption: { fontFamily: theme.font.heading, marginTop: 1, color: theme.colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.6 },
  title: { color: theme.colors.ink, fontFamily: theme.font.editorial, fontSize: 34, lineHeight: 42, fontWeight: '800', letterSpacing: -0.8 },
  sub: { color: theme.colors.muted, fontSize: 15, lineHeight: 23, marginTop: 8, marginBottom: 26 },
  label: { color: theme.colors.ink, fontSize: 13, fontWeight: '700', marginTop: 15, marginBottom: 8 },
  segmentLabel: { color: theme.colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.1, marginTop: 7, marginBottom: 10 },
  segment: { flexDirection: 'row', backgroundColor: '#EAE7E0', borderRadius: 21, padding: 5, marginBottom: 6 },
  segmentButton: { flex:1,minWidth:0,minHeight:49,paddingHorizontal:3, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: theme.colors.darkTeal },
  segmentText: { color: theme.colors.muted, fontSize:12,fontWeight:'800',textAlign:'center',flexShrink:1 },
  crewHint: {fontSize:12,lineHeight:19,color:theme.colors.muted,marginTop:12,marginBottom:3},
  segmentTextActive: { color: '#FFFFFF' },
  tradePicker:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10,backgroundColor:'#FFFFFF',borderRadius:16,borderWidth:1,borderColor:theme.colors.line,minHeight:52,paddingHorizontal:15,paddingVertical:12},
  tradeRow: { flexDirection: "row", flexWrap:"wrap", gap:8, paddingVertical:2 },
  tradeChip: { minHeight:48,justifyContent:"center",paddingHorizontal: 15, paddingVertical: 12, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth:1,borderColor:theme.colors.line },
  tradeChipActive: { backgroundColor: theme.colors.tealTint, borderWidth: 1, borderColor: theme.colors.teal },
  tradeChipText: { color: theme.colors.muted, fontSize: 13, fontWeight: '700' },
  tradeChipTextActive: { color: theme.colors.teal },
  input: { minHeight: 56, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.colors.line, color: theme.colors.ink, paddingHorizontal: 16, fontSize: 16 },
  passwordInputWrap: { minHeight: 56, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.colors.line, borderRadius: 16 },
  passwordInput: { flex:1,minWidth:0,minHeight:54, color: theme.colors.ink, fontSize: 16, paddingHorizontal: 16 },
  eyeButton: { width: 48, minHeight: 54, alignItems: 'center', justifyContent: 'center' },
  twoCol: { flexDirection: 'row', gap: 12 },
  half: { flex:1,minWidth:0 },
  primaryButton: { minHeight: 56, borderRadius: 28, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap:13,paddingHorizontal:14,paddingVertical:8,marginTop:20 },
  primaryButtonText: { fontFamily: theme.font.heading, color: '#FFFFFF', fontSize:16,fontWeight:'800',flexShrink:1,textAlign:'center' },
  disabled: { opacity: 0.5 },
  switchButton: { minHeight: 44, paddingVertical: 13, alignItems: 'center', justifyContent: 'center' },
  switchText: { color: theme.colors.teal, fontWeight:'800',fontSize:14,textAlign:'center' },
  switchTextDisabled: { color: theme.colors.muted },
  forgotPasswordButton: { alignSelf: 'flex-end', minHeight: 44, paddingVertical: 12, paddingLeft: 12 },
  forgotPasswordText: { color: theme.colors.teal, fontSize: 13, fontWeight: '700' },
  verifyCard: { backgroundColor: '#FFFFFF', borderRadius: 25, padding: 20, marginBottom: 10, ...theme.shadow },
  verifyCardTitle: { marginTop:12, color: theme.colors.ink, fontFamily: theme.font.heading, fontSize: 19, fontWeight: '800' },
  verifyCardText: { color: theme.colors.muted, fontSize: 14, lineHeight: 22, marginTop: 7 },
  passwordRules: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 9, gap: 10 },
  ruleText: { color: theme.colors.muted, fontSize: 12, fontWeight: '600' },
  ruleDone: { color: theme.colors.success },
  termsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 19, minHeight: 44 },
  checkbox: { width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, borderColor: '#B2B7B1', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  checkboxActive: { backgroundColor: theme.colors.teal, borderColor: theme.colors.teal },
  checkboxTick: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  termsText: { flex: 1, color: theme.colors.muted, fontSize: 13, lineHeight: 18 },
  progress:{marginBottom:24,gap:12},
  progressTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'},
  progressLabel:{fontSize:14,fontWeight:'700',color:theme.colors.ink},progressCount:{fontSize:13,color:theme.colors.muted},
  progressTrack:{flexDirection:'row',gap:7},progressBar:{height:5,borderRadius:5,backgroundColor:'#DCE5E1'},progressFilled:{backgroundColor:theme.colors.teal},
  progressName:{fontSize:12,color:theme.colors.muted},progressNameActive:{fontWeight:'800',color:theme.colors.darkTeal},
  roleList:{gap:10},
  roleCard:{flexDirection:'row',gap:12,padding:14,minHeight:86,alignItems:'center',borderRadius:20,borderWidth:1.5,borderColor:theme.colors.line,backgroundColor:'#FFFFFF'},
  roleSelected:{borderColor:theme.colors.teal,backgroundColor:'#F5FAF8'},
  roleIcon:{width:47,height:47,borderRadius:15,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center',marginBottom:0},
  roleIconSelected:{backgroundColor:theme.colors.darkTeal},roleCopy:{flex:1,minWidth:0,gap:4},
  roleTitle:{fontWeight:'800',fontSize:16,color:theme.colors.ink},
  roleDetail:{fontSize:13,lineHeight:19,color:theme.colors.muted},
  roleCheck:{width:23,height:23,borderRadius:12,borderWidth:1.5,borderColor:'#BCCBC7',alignItems:'center',justifyContent:'center'},
  roleCheckSelected:{backgroundColor:theme.colors.teal,borderColor:theme.colors.teal},
  identity:{flexDirection:'row',alignItems:'center',gap:12,padding:14,borderRadius:17,backgroundColor:theme.colors.tealTint},
  backButton:{flexDirection:'row',gap:7,alignItems:'center',alignSelf:'flex-start',minHeight:44,marginTop:10,paddingHorizontal:5},
  privatePhoneHint: {fontFamily:theme.font.body,color:theme.colors.muted,fontSize:11,lineHeight:17,marginTop:8,marginBottom:5},
});
