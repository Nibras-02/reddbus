/** City names for emails and push messages. The website has the same names in client/src/app/i18n. */
// prettier-ignore
const CITIES = {
  Bengaluru: { hi: 'बेंगलुरु', ta: 'பெங்களூரு', te: 'బెంగళూరు', ml: 'ബെംഗളൂരു' },
  Chennai: { hi: 'चेन्नई', ta: 'சென்னை', te: 'చెన్నై', ml: 'ചെന്നൈ' },
  Hyderabad: { hi: 'हैदराबाद', ta: 'ஹைதராபாத்', te: 'హైదరాబాద్', ml: 'ഹൈദരാബാദ്' },
  Mumbai: { hi: 'मुंबई', ta: 'மும்பை', te: 'ముంబై', ml: 'മുംബൈ' },
  Pune: { hi: 'पुणे', ta: 'புனே', te: 'పుణె', ml: 'പൂനെ' },
  Goa: { hi: 'गोवा', ta: 'கோவா', te: 'గోవా', ml: 'ഗോവ' },
  Kochi: { hi: 'कोच्चि', ta: 'கொச்சி', te: 'కొచ్చి', ml: 'കൊച്ചി' },
  Thiruvananthapuram: { hi: 'तिरुवनंतपुरम', ta: 'திருவனந்தபுரம்', te: 'తిరువనంతపురం', ml: 'തിരുവനന്തപുരം' },
  Coimbatore: { hi: 'कोयंबटूर', ta: 'கோயம்புத்தூர்', te: 'కోయంబత్తూరు', ml: 'കോയമ്പത്തൂർ' },
  Madurai: { hi: 'मदुरै', ta: 'மதுரை', te: 'మదురై', ml: 'മധുര' },
  Ooty: { hi: 'ऊटी', ta: 'ஊட்டி', te: 'ఊటీ', ml: 'ഊട്ടി' },
  Munnar: { hi: 'मुन्नार', ta: 'மூணாறு', te: 'మున్నార్', ml: 'മൂന്നാർ' },
  Mysuru: { hi: 'मैसूरु', ta: 'மைசூரு', te: 'మైసూరు', ml: 'മൈസൂരു' },
  Mangaluru: { hi: 'मंगलुरु', ta: 'மங்களூரு', te: 'మంగళూరు', ml: 'മംഗളൂരു' },
  Vijayawada: { hi: 'विजयवाड़ा', ta: 'விஜயவாடா', te: 'విజయవాడ', ml: 'വിജയവാഡ' },
  Visakhapatnam: { hi: 'विशाखापत्तनम', ta: 'விசாகப்பட்டினம்', te: 'విశాఖపట్నం', ml: 'വിശാഖപട്ടണം' },
  Tirupati: { hi: 'तिरुपति', ta: 'திருப்பதி', te: 'తిరుపతి', ml: 'തിരുപ്പതി' },
  Delhi: { hi: 'दिल्ली', ta: 'டெல்லி', te: 'ఢిల్లీ', ml: 'ഡൽഹി' },
  Jaipur: { hi: 'जयपुर', ta: 'ஜெய்ப்பூர்', te: 'జైపూర్', ml: 'ജയ്പൂർ' },
  Agra: { hi: 'आगरा', ta: 'ஆக்ரா', te: 'ఆగ్రా', ml: 'ആഗ്ര' },
  Manali: { hi: 'मनाली', ta: 'மணாலி', te: 'మనాలి', ml: 'മണാലി' },
  Ahmedabad: { hi: 'अहमदाबाद', ta: 'அகமதாபாத்', te: 'అహ్మదాబాద్', ml: 'അഹമ്മദാബാദ്' },
  Indore: { hi: 'इंदौर', ta: 'இந்தூர்', te: 'ఇండోర్', ml: 'ഇൻഡോർ' },
  Kolkata: { hi: 'कोलकाता', ta: 'கொல்கத்தா', te: 'కోల్‌కతా', ml: 'കൊൽക്കത്ത' },
  Siliguri: { hi: 'सिलीगुड़ी', ta: 'சிலிகுரி', te: 'సిలిగురి', ml: 'സിലിഗുരി' },
};

/** The name in this language, or the English one when there is no other. */
const cityName = (name, language) => CITIES[name]?.[language] || name;

module.exports = { CITIES, cityName };
