/**
 * Every notification text, by language. Placeholders such as {from} are filled
 * when the notification is shown, so old messages also follow a language change.
 * Place names stand alone ("Kochi - Munnar") in languages where a case ending
 * would have to be joined to the name.
 */
const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'ta', name: 'தமிழ்' },
  { code: 'te', name: 'తెలుగు' },
  { code: 'ml', name: 'മലയാളം' },
];

const TEXTS = {
  en: {
    booking_confirmed: ['Booking confirmed: {from} to {to}', 'Your ticket {reference} is ready. Board at {boarding} on {when}. Seats: {seats}.'],
    booking_cancelled: ['Booking cancelled: {from} to {to}', 'Your booking {reference} is cancelled. Refund: {refund}.'],
    trip_cancelled: ['Your bus is cancelled: {from} to {to}', 'The operator cancelled the bus for booking {reference} ({when}). You get the full price back: {refund}.'],
    trip_delayed: ['New departure time: {from} to {to}', 'Your bus is {minutes} minutes late. Board at {boarding} on {when}. Before: {before}. Booking {reference}.'],
    trip_on_time: ['Back on time: {from} to {to}', 'Your bus runs at its planned time again. Board at {boarding} on {when}. Booking {reference}.'],
    trip_reminder: ['Journey reminder: {from} to {to}', 'Your bus leaves soon. Board at {boarding} on {when}. Seats: {seats}. Booking {reference}.'],
    test: ['Test notification', 'Notifications work. You will hear from us about your bookings here.'],
    code: {
      hello: 'Hello {name},',
      verify: ['Verify your ReddBus account', 'Use this code to verify your email and join the community:'],
      reset: ['Reset your ReddBus password', 'Use this code to choose a new password:'],
      end: 'The code works for 15 minutes. If you did not ask for it, ignore this email.',
    },
    email: {
      hello: 'Hello {name},',
      reference: 'Booking', route: 'Route', bus: 'Bus', boarding: 'Boarding', dropping: 'Dropping', before: 'Earlier time',
      passengers: 'Passengers', total: 'Paid', refund: 'Refund', note: 'Message from the operator',
      openTicket: 'Open ticket', openOffer: 'See buses', openSite: 'Open ReddBus',
      why: 'You get this email because of your ReddBus account or booking.',
      settings: 'Notification settings', unsubscribe: 'Stop offers',
    },
  },
  hi: {
    booking_confirmed: ['बुकिंग पक्की हो गई: {from} से {to}', 'आपका टिकट {reference} तैयार है। चढ़ने की जगह और समय: {boarding}, {when}। सीटें: {seats}।'],
    booking_cancelled: ['बुकिंग रद्द हो गई: {from} से {to}', 'आपकी बुकिंग {reference} रद्द कर दी गई है। रिफ़ंड: {refund}।'],
    trip_cancelled: ['आपकी बस रद्द हो गई है: {from} से {to}', 'बुकिंग {reference} ({when}) की बस ऑपरेटर ने रद्द कर दी है। आपको पूरा पैसा वापस मिलेगा: {refund}।'],
    trip_delayed: ['बस का नया समय: {from} से {to}', 'आपकी बस {minutes} मिनट देरी से चलेगी। चढ़ने की जगह और नया समय: {boarding}, {when}। पहले का समय: {before}। बुकिंग {reference}।'],
    trip_on_time: ['बस फिर से समय पर है: {from} से {to}', 'आपकी बस अब अपने तय समय पर चलेगी। चढ़ने की जगह और समय: {boarding}, {when}। बुकिंग {reference}।'],
    trip_reminder: ['यात्रा की याद: {from} से {to}', 'आपकी बस जल्द चलने वाली है। चढ़ने की जगह और समय: {boarding}, {when}। सीटें: {seats}। बुकिंग {reference}।'],
    test: ['जाँच सूचना', 'सूचनाएँ काम कर रही हैं। आपकी बुकिंग की जानकारी यहाँ मिलेगी।'],
    code: {
      hello: 'नमस्ते {name},',
      verify: ['अपना ReddBus खाता सत्यापित करें', 'अपना ईमेल सत्यापित करने और समुदाय से जुड़ने के लिए यह कोड डालें:'],
      reset: ['अपना ReddBus पासवर्ड बदलें', 'नया पासवर्ड चुनने के लिए यह कोड डालें:'],
      end: 'यह कोड 15 मिनट तक काम करेगा। अगर आपने इसे नहीं माँगा था, तो इस ईमेल पर ध्यान न दें।',
    },
    email: {
      hello: 'नमस्ते {name},',
      reference: 'बुकिंग', route: 'रूट', bus: 'बस', boarding: 'चढ़ने की जगह', dropping: 'उतरने की जगह', before: 'पहले का समय',
      passengers: 'यात्री', total: 'भुगतान', refund: 'रिफ़ंड', note: 'ऑपरेटर का संदेश',
      openTicket: 'टिकट खोलें', openOffer: 'बसें देखें', openSite: 'ReddBus खोलें',
      why: 'यह ईमेल आपके ReddBus खाते या बुकिंग के कारण भेजा गया है।',
      settings: 'सूचना सेटिंग', unsubscribe: 'ऑफ़र बंद करें',
    },
  },
  ta: {
    booking_confirmed: ['முன்பதிவு உறுதியானது: {from} - {to}', 'உங்கள் டிக்கெட் {reference} தயார். ஏறும் இடம், நேரம்: {boarding}, {when}. இருக்கைகள்: {seats}.'],
    booking_cancelled: ['முன்பதிவு ரத்து செய்யப்பட்டது: {from} - {to}', 'உங்கள் முன்பதிவு {reference} ரத்து செய்யப்பட்டது. திரும்பக் கிடைக்கும் தொகை: {refund}.'],
    trip_cancelled: ['உங்கள் பேருந்து ரத்து செய்யப்பட்டது: {from} - {to}', 'முன்பதிவு {reference} ({when}) பேருந்தை நிறுவனம் ரத்து செய்துள்ளது. முழுத் தொகையும் திரும்பக் கிடைக்கும்: {refund}.'],
    trip_delayed: ['புதிய புறப்பாடு நேரம்: {from} - {to}', 'உங்கள் பேருந்து {minutes} நிமிடம் தாமதமாகப் புறப்படும். ஏறும் இடம், புதிய நேரம்: {boarding}, {when}. முந்தைய நேரம்: {before}. முன்பதிவு {reference}.'],
    trip_on_time: ['பேருந்து மீண்டும் சரியான நேரத்தில்: {from} - {to}', 'உங்கள் பேருந்து திட்டமிட்ட நேரத்திலேயே புறப்படும். ஏறும் இடம், நேரம்: {boarding}, {when}. முன்பதிவு {reference}.'],
    trip_reminder: ['பயண நினைவூட்டல்: {from} - {to}', 'உங்கள் பேருந்து விரைவில் புறப்படும். ஏறும் இடம், நேரம்: {boarding}, {when}. இருக்கைகள்: {seats}. முன்பதிவு {reference}.'],
    test: ['சோதனை அறிவிப்பு', 'அறிவிப்புகள் சரியாக வேலை செய்கின்றன. உங்கள் முன்பதிவு பற்றிய தகவல்கள் இங்கே வரும்.'],
    code: {
      hello: 'வணக்கம் {name},',
      verify: ['உங்கள் ReddBus கணக்கைச் சரிபார்க்கவும்', 'உங்கள் மின்னஞ்சலைச் சரிபார்த்து சமூகத்தில் சேர இந்தக் குறியீட்டைப் பயன்படுத்தவும்:'],
      reset: ['உங்கள் ReddBus கடவுச்சொல்லை மாற்றவும்', 'புதிய கடவுச்சொல்லை அமைக்க இந்தக் குறியீட்டைப் பயன்படுத்தவும்:'],
      end: 'இந்தக் குறியீடு 15 நிமிடங்கள் வரை செல்லும். நீங்கள் கேட்கவில்லை என்றால், இந்த மின்னஞ்சலைப் பொருட்படுத்த வேண்டாம்.',
    },
    email: {
      hello: 'வணக்கம் {name},',
      reference: 'முன்பதிவு', route: 'வழித்தடம்', bus: 'பேருந்து', boarding: 'ஏறும் இடம்', dropping: 'இறங்கும் இடம்', before: 'முந்தைய நேரம்',
      passengers: 'பயணிகள்', total: 'செலுத்திய தொகை', refund: 'திரும்பக் கிடைக்கும் தொகை', note: 'நிறுவனத்தின் செய்தி',
      openTicket: 'டிக்கெட்டைத் திற', openOffer: 'பேருந்துகளைப் பார்', openSite: 'ReddBus திற',
      why: 'உங்கள் ReddBus கணக்கு அல்லது முன்பதிவு தொடர்பாக இந்த மின்னஞ்சல் அனுப்பப்பட்டது.',
      settings: 'அறிவிப்பு அமைப்புகள்', unsubscribe: 'சலுகைகளை நிறுத்து',
    },
  },
  te: {
    booking_confirmed: ['బుకింగ్ ఖరారైంది: {from} - {to}', 'మీ టికెట్ {reference} సిద్ధంగా ఉంది. ఎక్కే స్థలం, సమయం: {boarding}, {when}. సీట్లు: {seats}.'],
    booking_cancelled: ['బుకింగ్ రద్దయింది: {from} - {to}', 'మీ బుకింగ్ {reference} రద్దయింది. తిరిగి వచ్చే మొత్తం: {refund}.'],
    trip_cancelled: ['మీ బస్సు రద్దయింది: {from} - {to}', 'బుకింగ్ {reference} ({when}) బస్సును ఆపరేటర్ రద్దు చేశారు. మీకు పూర్తి మొత్తం తిరిగి వస్తుంది: {refund}.'],
    trip_delayed: ['బస్సు కొత్త సమయం: {from} - {to}', 'మీ బస్సు {minutes} నిమిషాలు ఆలస్యంగా బయలుదేరుతుంది. ఎక్కే స్థలం, కొత్త సమయం: {boarding}, {when}. ముందటి సమయం: {before}. బుకింగ్ {reference}.'],
    trip_on_time: ['బస్సు మళ్లీ సమయానికే: {from} - {to}', 'మీ బస్సు ముందుగా అనుకున్న సమయానికే బయలుదేరుతుంది. ఎక్కే స్థలం, సమయం: {boarding}, {when}. బుకింగ్ {reference}.'],
    trip_reminder: ['ప్రయాణ రిమైండర్: {from} - {to}', 'మీ బస్సు త్వరలో బయలుదేరుతుంది. ఎక్కే స్థలం, సమయం: {boarding}, {when}. సీట్లు: {seats}. బుకింగ్ {reference}.'],
    test: ['పరీక్ష నోటిఫికేషన్', 'నోటిఫికేషన్లు పనిచేస్తున్నాయి. మీ బుకింగ్‌ల సమాచారం ఇక్కడ వస్తుంది.'],
    code: {
      hello: 'నమస్తే {name},',
      verify: ['మీ ReddBus ఖాతాను ధృవీకరించండి', 'మీ ఈమెయిల్‌ను ధృవీకరించి కమ్యూనిటీలో చేరడానికి ఈ కోడ్ వాడండి:'],
      reset: ['మీ ReddBus పాస్‌వర్డ్‌ను మార్చండి', 'కొత్త పాస్‌వర్డ్ పెట్టుకోవడానికి ఈ కోడ్ వాడండి:'],
      end: 'ఈ కోడ్ 15 నిమిషాలు పనిచేస్తుంది. మీరు దీన్ని అడగకపోతే, ఈ ఈమెయిల్‌ను పట్టించుకోకండి.',
    },
    email: {
      hello: 'నమస్తే {name},',
      reference: 'బుకింగ్', route: 'మార్గం', bus: 'బస్సు', boarding: 'ఎక్కే స్థలం', dropping: 'దిగే స్థలం', before: 'ముందటి సమయం',
      passengers: 'ప్రయాణికులు', total: 'చెల్లించినది', refund: 'తిరిగి వచ్చే మొత్తం', note: 'ఆపరేటర్ సందేశం',
      openTicket: 'టికెట్ తెరవండి', openOffer: 'బస్సులు చూడండి', openSite: 'ReddBus తెరవండి',
      why: 'మీ ReddBus ఖాతా లేదా బుకింగ్ కారణంగా ఈ ఈమెయిల్ పంపాము.',
      settings: 'నోటిఫికేషన్ సెట్టింగ్‌లు', unsubscribe: 'ఆఫర్లు ఆపండి',
    },
  },
  ml: {
    booking_confirmed: ['ബുക്കിംഗ് സ്ഥിരീകരിച്ചു: {from} - {to}', 'നിങ്ങളുടെ ടിക്കറ്റ് {reference} തയ്യാറാണ്. കയറേണ്ട സ്ഥലവും സമയവും: {boarding}, {when}. സീറ്റുകൾ: {seats}.'],
    booking_cancelled: ['ബുക്കിംഗ് റദ്ദാക്കി: {from} - {to}', 'നിങ്ങളുടെ ബുക്കിംഗ് {reference} റദ്ദാക്കി. തിരികെ ലഭിക്കുന്ന തുക: {refund}.'],
    trip_cancelled: ['നിങ്ങളുടെ ബസ് റദ്ദാക്കി: {from} - {to}', 'ബുക്കിംഗ് {reference} ({when}) ബസ് ഓപ്പറേറ്റർ റദ്ദാക്കി. മുഴുവൻ തുകയും തിരികെ ലഭിക്കും: {refund}.'],
    trip_delayed: ['ബസിന്റെ പുതിയ സമയം: {from} - {to}', 'നിങ്ങളുടെ ബസ് {minutes} മിനിറ്റ് വൈകും. കയറേണ്ട സ്ഥലവും പുതിയ സമയവും: {boarding}, {when}. മുൻപത്തെ സമയം: {before}. ബുക്കിംഗ് {reference}.'],
    trip_on_time: ['ബസ് വീണ്ടും കൃത്യസമയത്ത്: {from} - {to}', 'നിങ്ങളുടെ ബസ് നേരത്തെ നിശ്ചയിച്ച സമയത്തുതന്നെ പുറപ്പെടും. കയറേണ്ട സ്ഥലവും സമയവും: {boarding}, {when}. ബുക്കിംഗ് {reference}.'],
    trip_reminder: ['യാത്രാ ഓർമ്മപ്പെടുത്തൽ: {from} - {to}', 'നിങ്ങളുടെ ബസ് ഉടൻ പുറപ്പെടും. കയറേണ്ട സ്ഥലവും സമയവും: {boarding}, {when}. സീറ്റുകൾ: {seats}. ബുക്കിംഗ് {reference}.'],
    test: ['പരീക്ഷണ അറിയിപ്പ്', 'അറിയിപ്പുകൾ പ്രവർത്തിക്കുന്നുണ്ട്. നിങ്ങളുടെ ബുക്കിംഗ് വിവരങ്ങൾ ഇവിടെ ലഭിക്കും.'],
    code: {
      hello: 'നമസ്കാരം {name},',
      verify: ['നിങ്ങളുടെ ReddBus അക്കൗണ്ട് സ്ഥിരീകരിക്കുക', 'ഇമെയിൽ സ്ഥിരീകരിച്ച് കമ്മ്യൂണിറ്റിയിൽ ചേരാൻ ഈ കോഡ് ഉപയോഗിക്കുക:'],
      reset: ['നിങ്ങളുടെ ReddBus പാസ്‌വേഡ് മാറ്റുക', 'പുതിയ പാസ്‌വേഡ് തിരഞ്ഞെടുക്കാൻ ഈ കോഡ് ഉപയോഗിക്കുക:'],
      end: 'ഈ കോഡ് 15 മിനിറ്റ് പ്രവർത്തിക്കും. നിങ്ങൾ ഇത് ആവശ്യപ്പെട്ടിട്ടില്ലെങ്കിൽ ഈ ഇമെയിൽ അവഗണിക്കുക.',
    },
    email: {
      hello: 'നമസ്കാരം {name},',
      reference: 'ബുക്കിംഗ്', route: 'റൂട്ട്', bus: 'ബസ്', boarding: 'കയറേണ്ട സ്ഥലം', dropping: 'ഇറങ്ങേണ്ട സ്ഥലം', before: 'മുൻപത്തെ സമയം',
      passengers: 'യാത്രക്കാർ', total: 'അടച്ച തുക', refund: 'തിരികെ ലഭിക്കുന്ന തുക', note: 'ഓപ്പറേറ്ററുടെ സന്ദേശം',
      openTicket: 'ടിക്കറ്റ് തുറക്കുക', openOffer: 'ബസുകൾ കാണുക', openSite: 'ReddBus തുറക്കുക',
      why: 'നിങ്ങളുടെ ReddBus അക്കൗണ്ടോ ബുക്കിംഗോ കാരണമാണ് ഈ ഇമെയിൽ അയച്ചത്.',
      settings: 'അറിയിപ്പ് ക്രമീകരണങ്ങൾ', unsubscribe: 'ഓഫറുകൾ നിർത്തുക',
    },
  },
};

const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);

module.exports = { LANGUAGES, LANGUAGE_CODES, TEXTS };
