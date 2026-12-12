const DATA = {"langs": ["bn", "hi", "mr", "gu", "pa", "or", "ta", "te", "kn", "ml"], "lex": {"bn": {"name": "নাম", "day": "দিন", "ticket": "টিকিট", "train": "ট্রেন", "distance": "দূরত্ব", "cls": "শ্রেণি", "passengers": "যাত্রী", "fare_km": "প্রতি কিমি ভাড়া", "fare": "মূল ভাড়া", "concession": "ছাড়", "fee": "সংরক্ষণ ফি", "paid": "মোট প্রদত্ত", "departure": "যাত্রার দিন", "rules": "বাতিলের নিয়ম", "hours": "ঘণ্টা", "per_passenger": "জনপ্রতি", "deduct": "কাটা হবে", "of_fare": "ছাড়ের পর ভাড়ার", "higher": "যেটি বেশি", "no_refund": "কোনো ফেরত নেই", "nonrefundable": "সংরক্ষণ ফি ফেরতযোগ্য নয়", "passbook": "পাসবই", "account": "হিসাব নং", "opening": "প্রারম্ভিক জমা", "credit": "জমা", "debit": "খরচ", "salary": "বেতন", "transfer": "পাঠানো", "received": "প্রাপ্ত", "refund": "ফেরত", "reversal": "ব্যর্থ লেনদেন ফেরত", "bill": "বিদ্যুৎ বিল", "bill_no": "বিল নং", "units": "ইউনিট", "slab": "প্রতি ইউনিট হার", "fixed": "স্থায়ী চার্জ", "due": "শেষ তারিখ (দিন)", "late_fee": "দেরিতে জরিমানা প্রতিদিন", "total": "মোট", "above": "এর বেশি"}, "hi": {"name": "नाम", "day": "दिन", "ticket": "टिकट", "train": "ट्रेन", "distance": "दूरी", "cls": "श्रेणी", "passengers": "यात्री", "fare_km": "प्रति किमी किराया", "fare": "मूल किराया", "concession": "रियायत", "fee": "आरक्षण शुल्क", "paid": "कुल भुगतान", "departure": "प्रस्थान दिन", "rules": "रद्दीकरण नियम", "hours": "घंटे", "per_passenger": "प्रति यात्री", "deduct": "कटौती", "of_fare": "रियायत के बाद किराये का", "higher": "जो अधिक हो", "no_refund": "कोई वापसी नहीं", "nonrefundable": "आरक्षण शुल्क वापस नहीं होता", "passbook": "पासबुक", "account": "खाता संख्या", "opening": "प्रारंभिक शेष", "credit": "जमा", "debit": "निकासी", "salary": "वेतन", "transfer": "भेजा", "received": "प्राप्त", "refund": "वापसी", "reversal": "असफल लेनदेन वापसी", "bill": "बिजली बिल", "bill_no": "बिल संख्या", "units": "यूनिट", "slab": "प्रति यूनिट दर", "fixed": "स्थायी शुल्क", "due": "अंतिम तिथि (दिन)", "late_fee": "विलंब शुल्क प्रतिदिन", "total": "कुल", "above": "से अधिक"}, "mr": {"name": "नाव", "day": "दिवस", "ticket": "तिकीट", "train": "रेल्वे गाडी", "distance": "अंतर", "cls": "वर्ग", "passengers": "प्रवासी", "fare_km": "प्रति किमी भाडे", "fare": "मूळ भाडे", "concession": "सवलत", "fee": "आरक्षण शुल्क", "paid": "एकूण भरलेले", "departure": "प्रस्थान दिवस", "rules": "रद्द करण्याचे नियम", "hours": "तास", "per_passenger": "प्रति प्रवासी", "deduct": "वजावट", "of_fare": "सवलतीनंतरच्या भाड्याचे", "higher": "जे जास्त असेल", "no_refund": "परतावा नाही", "nonrefundable": "आरक्षण शुल्क परत मिळत नाही", "passbook": "पासबुक", "account": "खाते क्रमांक", "opening": "सुरुवातीची शिल्लक", "credit": "जमा", "debit": "नावे", "salary": "पगार", "transfer": "पाठवले", "received": "मिळाले", "refund": "परतावा", "reversal": "अयशस्वी व्यवहार परत", "bill": "वीज बिल", "bill_no": "बिल क्रमांक", "units": "युनिट", "slab": "प्रति युनिट दर", "fixed": "स्थिर आकार", "due": "अंतिम मुदत (दिवस)", "late_fee": "विलंब शुल्क प्रतिदिन", "total": "एकूण", "above": "पेक्षा जास्त"}, "gu": {"name": "નામ", "day": "દિવસ", "ticket": "ટિકિટ", "train": "ટ્રેન", "distance": "અંતર", "cls": "વર્ગ", "passengers": "મુસાફરો", "fare_km": "પ્રતિ કિમી ભાડું", "fare": "મૂળ ભાડું", "concession": "રાહત", "fee": "આરક્ષણ ફી", "paid": "કુલ ચૂકવેલ", "departure": "પ્રસ્થાન દિવસ", "rules": "રદ કરવાના નિયમો", "hours": "કલાક", "per_passenger": "પ્રતિ મુસાફર", "deduct": "કપાત", "of_fare": "રાહત પછીના ભાડાનું", "higher": "જે વધુ હોય", "no_refund": "કોઈ રિફંડ નહીં", "nonrefundable": "આરક્ષણ ફી પરત મળતી નથી", "passbook": "પાસબુક", "account": "ખાતા નંબર", "opening": "શરૂઆતની બાકી", "credit": "જમા", "debit": "ઉધાર", "salary": "પગાર", "transfer": "મોકલ્યા", "received": "મળ્યા", "refund": "રિફંડ", "reversal": "નિષ્ફળ વ્યવહાર પરત", "bill": "વીજળી બિલ", "bill_no": "બિલ નંબર", "units": "યુનિટ", "slab": "પ્રતિ યુનિટ દર", "fixed": "સ્થિર ચાર્જ", "due": "છેલ્લી તારીખ (દિવસ)", "late_fee": "વિલંબ ફી પ્રતિ દિવસ", "total": "કુલ", "above": "થી વધુ"}, "pa": {"name": "ਨਾਮ", "day": "ਦਿਨ", "ticket": "ਟਿਕਟ", "train": "ਰੇਲਗੱਡੀ", "distance": "ਦੂਰੀ", "cls": "ਸ਼੍ਰੇਣੀ", "passengers": "ਯਾਤਰੀ", "fare_km": "ਪ੍ਰਤੀ ਕਿਮੀ ਕਿਰਾਇਆ", "fare": "ਮੂਲ ਕਿਰਾਇਆ", "concession": "ਰਿਆਇਤ", "fee": "ਰਿਜ਼ਰਵੇਸ਼ਨ ਫੀਸ", "paid": "ਕੁੱਲ ਭੁਗਤਾਨ", "departure": "ਰਵਾਨਗੀ ਦਿਨ", "rules": "ਰੱਦ ਕਰਨ ਦੇ ਨਿਯਮ", "hours": "ਘੰਟੇ", "per_passenger": "ਪ੍ਰਤੀ ਯਾਤਰੀ", "deduct": "ਕਟੌਤੀ", "of_fare": "ਰਿਆਇਤ ਤੋਂ ਬਾਅਦ ਕਿਰਾਏ ਦਾ", "higher": "ਜੋ ਵੱਧ ਹੋਵੇ", "no_refund": "ਕੋਈ ਵਾਪਸੀ ਨਹੀਂ", "nonrefundable": "ਰਿਜ਼ਰਵੇਸ਼ਨ ਫੀਸ ਵਾਪਸ ਨਹੀਂ ਹੁੰਦੀ", "passbook": "ਪਾਸਬੁੱਕ", "account": "ਖਾਤਾ ਨੰਬਰ", "opening": "ਸ਼ੁਰੂਆਤੀ ਬਕਾਇਆ", "credit": "ਜਮ੍ਹਾਂ", "debit": "ਨਿਕਾਸੀ", "salary": "ਤਨਖਾਹ", "transfer": "ਭੇਜੇ", "received": "ਪ੍ਰਾਪਤ", "refund": "ਵਾਪਸੀ", "reversal": "ਅਸਫਲ ਲੈਣ-ਦੇਣ ਵਾਪਸੀ", "bill": "ਬਿਜਲੀ ਬਿੱਲ", "bill_no": "ਬਿੱਲ ਨੰਬਰ", "units": "ਯੂਨਿਟ", "slab": "ਪ੍ਰਤੀ ਯੂਨਿਟ ਦਰ", "fixed": "ਸਥਾਈ ਚਾਰਜ", "due": "ਆਖਰੀ ਤਾਰੀਖ (ਦਿਨ)", "late_fee": "ਦੇਰੀ ਜੁਰਮਾਨਾ ਪ੍ਰਤੀ ਦਿਨ", "total": "ਕੁੱਲ", "above": "ਤੋਂ ਵੱਧ"}, "or": {"name": "ନାମ", "day": "ଦିନ", "ticket": "ଟିକେଟ", "train": "ଟ୍ରେନ", "distance": "ଦୂରତା", "cls": "ଶ୍ରେଣୀ", "passengers": "ଯାତ୍ରୀ", "fare_km": "ପ୍ରତି କିମି ଭଡ଼ା", "fare": "ମୂଳ ଭଡ଼ା", "concession": "ରିହାତି", "fee": "ସଂରକ୍ଷଣ ଶୁଳ୍କ", "paid": "ମୋଟ ଦେୟ", "departure": "ପ୍ରସ୍ଥାନ ଦିନ", "rules": "ବାତିଲ ନିୟମ", "hours": "ଘଣ୍ଟା", "per_passenger": "ଯାତ୍ରୀ ପିଛା", "deduct": "କଟାଯିବ", "of_fare": "ରିହାତି ପରେ ଭଡ଼ାର", "higher": "ଯାହା ଅଧିକ", "no_refund": "କୌଣସି ଫେରସ୍ତ ନାହିଁ", "nonrefundable": "ସଂରକ୍ଷଣ ଶୁଳ୍କ ଫେରସ୍ତ ହୁଏ ନାହିଁ", "passbook": "ପାସବୁକ", "account": "ଖାତା ନମ୍ବର", "opening": "ପ୍ରାରମ୍ଭିକ ବାକି", "credit": "ଜମା", "debit": "ଡେବିଟ", "salary": "ଦରମା", "transfer": "ପଠାଗଲା", "received": "ପ୍ରାପ୍ତ", "refund": "ଫେରସ୍ତ", "reversal": "ବିଫଳ କାରବାର ଫେରସ୍ତ", "bill": "ବିଦ୍ୟୁତ ବିଲ", "bill_no": "ବିଲ ନମ୍ବର", "units": "ୟୁନିଟ", "slab": "ପ୍ରତି ୟୁନିଟ ଦର", "fixed": "ସ୍ଥାୟୀ ଶୁଳ୍କ", "due": "ଶେଷ ତାରିଖ (ଦିନ)", "late_fee": "ବିଳମ୍ବ ଶୁଳ୍କ ପ୍ରତିଦିନ", "total": "ମୋଟ", "above": "ରୁ ଅଧିକ"}, "ta": {"name": "பெயர்", "day": "நாள்", "ticket": "பயணச்சீட்டு", "train": "ரயில்", "distance": "தூரம்", "cls": "வகுப்பு", "passengers": "பயணிகள்", "fare_km": "கி.மீ.க்கு கட்டணம்", "fare": "அடிப்படை கட்டணம்", "concession": "சலுகை", "fee": "முன்பதிவு கட்டணம்", "paid": "மொத்தம் செலுத்தியது", "departure": "புறப்படும் நாள்", "rules": "ரத்து விதிகள்", "hours": "மணி நேரம்", "per_passenger": "ஒரு பயணிக்கு", "deduct": "பிடித்தம்", "of_fare": "சலுகைக்குப் பின் கட்டணத்தில்", "higher": "எது அதிகமோ", "no_refund": "திருப்பித் தொகை இல்லை", "nonrefundable": "முன்பதிவு கட்டணம் திருப்பித் தரப்படாது", "passbook": "கணக்குப் புத்தகம்", "account": "கணக்கு எண்", "opening": "தொடக்க இருப்பு", "credit": "வரவு", "debit": "பற்று", "salary": "சம்பளம்", "transfer": "அனுப்பியது", "received": "பெற்றது", "refund": "திருப்பம்", "reversal": "தோல்வியுற்ற பரிவர்த்தனை திருப்பம்", "bill": "மின் கட்டண ரசீது", "bill_no": "ரசீது எண்", "units": "யூனிட்", "slab": "யூனிட்டுக்கு விலை", "fixed": "நிலையான கட்டணம்", "due": "கடைசி நாள்", "late_fee": "தாமதக் கட்டணம் ஒரு நாளுக்கு", "total": "மொத்தம்", "above": "க்கு மேல்"}, "te": {"name": "పేరు", "day": "రోజు", "ticket": "టికెట్", "train": "రైలు", "distance": "దూరం", "cls": "తరగతి", "passengers": "ప్రయాణికులు", "fare_km": "కి.మీ.కు ఛార్జీ", "fare": "మూల ఛార్జీ", "concession": "రాయితీ", "fee": "రిజర్వేషన్ రుసుము", "paid": "మొత్తం చెల్లింపు", "departure": "బయలుదేరే రోజు", "rules": "రద్దు నియమాలు", "hours": "గంటలు", "per_passenger": "ఒక్కో ప్రయాణికుడికి", "deduct": "కోత", "of_fare": "రాయితీ తర్వాత ఛార్జీలో", "higher": "ఏది ఎక్కువైతే అది", "no_refund": "వాపసు లేదు", "nonrefundable": "రిజర్వేషన్ రుసుము తిరిగి ఇవ్వబడదు", "passbook": "పాస్‌బుక్", "account": "ఖాతా సంఖ్య", "opening": "ప్రారంభ నిల్వ", "credit": "జమ", "debit": "డెబిట్", "salary": "జీతం", "transfer": "పంపినది", "received": "అందినది", "refund": "వాపసు", "reversal": "విఫల లావాదేవీ వాపసు", "bill": "విద్యుత్ బిల్లు", "bill_no": "బిల్లు సంఖ్య", "units": "యూనిట్లు", "slab": "యూనిట్‌కు ధర", "fixed": "స్థిర ఛార్జీ", "due": "చివరి తేదీ (రోజు)", "late_fee": "ఆలస్య రుసుము రోజుకు", "total": "మొత్తం", "above": "పైన"}, "kn": {"name": "ಹೆಸರು", "day": "ದಿನ", "ticket": "ಟಿಕೆಟ್", "train": "ರೈಲು", "distance": "ದೂರ", "cls": "ದರ್ಜೆ", "passengers": "ಪ್ರಯಾಣಿಕರು", "fare_km": "ಪ್ರತಿ ಕಿ.ಮೀ. ದರ", "fare": "ಮೂಲ ದರ", "concession": "ರಿಯಾಯಿತಿ", "fee": "ಕಾಯ್ದಿರಿಸುವ ಶುಲ್ಕ", "paid": "ಒಟ್ಟು ಪಾವತಿ", "departure": "ಹೊರಡುವ ದಿನ", "rules": "ರದ್ದತಿ ನಿಯಮಗಳು", "hours": "ಗಂಟೆ", "per_passenger": "ಪ್ರತಿ ಪ್ರಯಾಣಿಕರಿಗೆ", "deduct": "ಕಡಿತ", "of_fare": "ರಿಯಾಯಿತಿ ನಂತರದ ದರದ", "higher": "ಯಾವುದು ಹೆಚ್ಚೋ ಅದು", "no_refund": "ಮರುಪಾವತಿ ಇಲ್ಲ", "nonrefundable": "ಕಾಯ್ದಿರಿಸುವ ಶುಲ್ಕ ಮರುಪಾವತಿಯಾಗುವುದಿಲ್ಲ", "passbook": "ಪಾಸ್‌ಬುಕ್", "account": "ಖಾತೆ ಸಂಖ್ಯೆ", "opening": "ಆರಂಭಿಕ ಶಿಲ್ಕು", "credit": "ಜಮೆ", "debit": "ಖರ್ಚು", "salary": "ಸಂಬಳ", "transfer": "ಕಳುಹಿಸಿದ್ದು", "received": "ಸ್ವೀಕರಿಸಿದ್ದು", "refund": "ಮರುಪಾವತಿ", "reversal": "ವಿಫಲ ವಹಿವಾಟು ಹಿಂತಿರುಗಿಸುವಿಕೆ", "bill": "ವಿದ್ಯುತ್ ಬಿಲ್", "bill_no": "ಬಿಲ್ ಸಂಖ್ಯೆ", "units": "ಯೂನಿಟ್", "slab": "ಪ್ರತಿ ಯೂನಿಟ್ ದರ", "fixed": "ಸ್ಥಿರ ಶುಲ್ಕ", "due": "ಕೊನೆಯ ದಿನಾಂಕ (ದಿನ)", "late_fee": "ತಡ ಶುಲ್ಕ ಪ್ರತಿ ದಿನ", "total": "ಒಟ್ಟು", "above": "ಕ್ಕಿಂತ ಹೆಚ್ಚು"}, "ml": {"name": "പേര്", "day": "ദിവസം", "ticket": "ടിക്കറ്റ്", "train": "ട്രെയിൻ", "distance": "ദൂരം", "cls": "ക്ലാസ്", "passengers": "യാത്രക്കാർ", "fare_km": "കി.മീ.ക്ക് നിരക്ക്", "fare": "അടിസ്ഥാന നിരക്ക്", "concession": "ഇളവ്", "fee": "റിസർവേഷൻ ഫീസ്", "paid": "ആകെ അടച്ചത്", "departure": "പുറപ്പെടുന്ന ദിവസം", "rules": "റദ്ദാക്കൽ നിയമങ്ങൾ", "hours": "മണിക്കൂർ", "per_passenger": "ഓരോ യാത്രക്കാരനും", "deduct": "കിഴിവ്", "of_fare": "ഇളവിനു ശേഷമുള്ള നിരക്കിന്റെ", "higher": "ഏതാണോ കൂടുതൽ", "no_refund": "റീഫണ്ട് ഇല്ല", "nonrefundable": "റിസർവേഷൻ ഫീസ് തിരികെ നൽകില്ല", "passbook": "പാസ്ബുക്ക്", "account": "അക്കൗണ്ട് നമ്പർ", "opening": "പ്രാരംഭ ബാക്കി", "credit": "വരവ്", "debit": "പറ്റ്", "salary": "ശമ്പളം", "transfer": "അയച്ചത്", "received": "ലഭിച്ചത്", "refund": "റീഫണ്ട്", "reversal": "പരാജയപ്പെട്ട ഇടപാട് തിരിച്ചടവ്", "bill": "വൈദ്യുതി ബിൽ", "bill_no": "ബിൽ നമ്പർ", "units": "യൂണിറ്റ്", "slab": "യൂണിറ്റിന് നിരക്ക്", "fixed": "സ്ഥിര നിരക്ക്", "due": "അവസാന തീയതി (ദിവസം)", "late_fee": "വൈകിയാൽ പിഴ ദിവസം തോറും", "total": "ആകെ", "above": "ന് മുകളിൽ"}}, "questions": {"q_refund": {"bn": "PNR {pnr} টিকিটটি যাত্রার {h} ঘণ্টা আগে বাতিল করলে কত টাকা ফেরত পাওয়া যাবে?", "hi": "यदि PNR {pnr} का टिकट प्रस्थान से {h} घंटे पहले रद्द किया जाए, तो कितने रुपये वापस मिलेंगे?", "mr": "PNR {pnr} चे तिकीट प्रस्थानाच्या {h} तास आधी रद्द केल्यास किती रुपये परत मिळतील?", "gu": "PNR {pnr} ની ટિકિટ પ્રસ્થાનના {h} કલાક પહેલાં રદ કરવામાં આવે તો કેટલા રૂપિયા પરત મળશે?", "pa": "ਜੇ PNR {pnr} ਦੀ ਟਿਕਟ ਰਵਾਨਗੀ ਤੋਂ {h} ਘੰਟੇ ਪਹਿਲਾਂ ਰੱਦ ਕੀਤੀ ਜਾਵੇ, ਤਾਂ ਕਿੰਨੇ ਰੁਪਏ ਵਾਪਸ ਮਿਲਣਗੇ?", "or": "PNR {pnr} ଟିକେଟ ପ୍ରସ୍ଥାନର {h} ଘଣ୍ଟା ପୂର୍ବରୁ ବାତିଲ କଲେ କେତେ ଟଙ୍କା ଫେରସ୍ତ ମିଳିବ?", "ta": "PNR {pnr} பயணச்சீட்டு புறப்படுவதற்கு {h} மணி நேரம் முன் ரத்து செய்யப்பட்டால் எவ்வளவு ரூபாய் திருப்பித் தரப்படும்?", "te": "PNR {pnr} టికెట్‌ను బయలుదేరడానికి {h} గంటల ముందు రద్దు చేస్తే ఎన్ని రూపాయలు తిరిగి వస్తాయి?", "kn": "PNR {pnr} ಟಿಕೆಟ್ ಅನ್ನು ಹೊರಡುವ {h} ಗಂಟೆ ಮೊದಲು ರದ್ದುಗೊಳಿಸಿದರೆ ಎಷ್ಟು ರೂಪಾಯಿ ಮರುಪಾವತಿಯಾಗುತ್ತದೆ?", "ml": "PNR {pnr} ടിക്കറ്റ് പുറപ്പെടുന്നതിന് {h} മണിക്കൂർ മുമ്പ് റദ്ദാക്കിയാൽ എത്ര രൂപ തിരികെ ലഭിക്കും?"}, "q_balance": {"bn": "উপরের লেনদেনগুলির পর হিসাব {acct}-এর শেষ জমা কত?", "hi": "ऊपर के लेनदेन के बाद खाता {acct} में अंतिम शेष कितना है?", "mr": "वरील व्यवहारांनंतर खाते {acct} मधील अंतिम शिल्लक किती आहे?", "gu": "ઉપરના વ્યવહારો પછી ખાતા {acct} માં અંતિમ બાકી કેટલી છે?", "pa": "ਉੱਪਰਲੇ ਲੈਣ-ਦੇਣ ਤੋਂ ਬਾਅਦ ਖਾਤਾ {acct} ਵਿੱਚ ਅੰਤਿਮ ਬਕਾਇਆ ਕਿੰਨਾ ਹੈ?", "or": "ଉପରୋକ୍ତ କାରବାର ପରେ ଖାତା {acct} ରେ ଶେଷ ବାକି କେତେ?", "ta": "மேலே உள்ள பரிவர்த்தனைகளுக்குப் பிறகு கணக்கு {acct} இல் இறுதி இருப்பு எவ்வளவு?", "te": "పై లావాదేవీల తర్వాత ఖాతా {acct} లో చివరి నిల్వ ఎంత?", "kn": "ಮೇಲಿನ ವಹಿವಾಟುಗಳ ನಂತರ ಖಾತೆ {acct} ನಲ್ಲಿ ಅಂತಿಮ ಶಿಲ್ಕು ಎಷ್ಟು?", "ml": "മുകളിലെ ഇടപാടുകൾക്കു ശേഷം അക്കൗണ്ട് {acct} ൽ അവസാന ബാക്കി എത്ര?"}, "q_payable": {"bn": "দিন {pday}-এ পরিশোধ করলে এই নথিতে মোট কত টাকা দিতে হবে?", "hi": "यदि दिन {pday} को भुगतान किया जाए, तो इस दस्तावेज़ पर कुल कितने रुपये देने होंगे?", "mr": "दिवस {pday} रोजी भरणा केल्यास या दस्तऐवजावर एकूण किती रुपये भरावे लागतील?", "gu": "જો દિવસ {pday} એ ચુકવણી થાય, તો આ દસ્તાવેજ પર કુલ કેટલા રૂપિયા ચૂકવવા પડશે?", "pa": "ਜੇ ਦਿਨ {pday} ਨੂੰ ਭੁਗਤਾਨ ਕੀਤਾ ਜਾਵੇ, ਤਾਂ ਇਸ ਦਸਤਾਵੇਜ਼ ਉੱਤੇ ਕੁੱਲ ਕਿੰਨੇ ਰੁਪਏ ਦੇਣੇ ਪੈਣਗੇ?", "or": "ଦିନ {pday} ରେ ଦେୟ କଲେ ଏହି ଦଲିଲରେ ମୋଟ କେତେ ଟଙ୍କା ଦେବାକୁ ପଡ଼ିବ?", "ta": "நாள் {pday} அன்று செலுத்தினால் இந்த ஆவணத்தில் மொத்தம் எவ்வளவு ரூபாய் செலுத்த வேண்டும்?", "te": "రోజు {pday} న చెల్లిస్తే ఈ పత్రంపై మొత్తం ఎన్ని రూపాయలు చెల్లించాలి?", "kn": "ದಿನ {pday} ರಂದು ಪಾವತಿಸಿದರೆ ಈ ದಾಖಲೆಯಲ್ಲಿ ಒಟ್ಟು ಎಷ್ಟು ರೂಪಾಯಿ ಪಾವತಿಸಬೇಕು?", "ml": "ദിവസം {pday} ന് അടച്ചാൽ ഈ രേഖയിൽ ആകെ എത്ര രൂപ അടയ്ക്കണം?"}}, "names": {"bn": ["সুমিত্রা দাস", "অরিন্দম ঘোষ", "পারমিতা সেন", "রাজীব মণ্ডল"], "hi": ["सुनीता वर्मा", "राकेश यादव", "पूजा शर्मा", "अमित गुप्ता"], "mr": ["स्नेहा पाटील", "गणेश जाधव", "प्रिया कुलकर्णी", "संदीप शिंदे"], "gu": ["હેતલ પટેલ", "જીગ્નેશ શાહ", "નિરાલી દેસાઈ", "મિતેશ પંડ્યા"], "pa": ["ਗੁਰਪ੍ਰੀਤ ਕੌਰ", "ਹਰਜੀਤ ਸਿੰਘ", "ਮਨਪ੍ਰੀਤ ਕੌਰ", "ਬਲਵਿੰਦਰ ਸਿੰਘ"], "or": ["ସୁଜାତା ମହାନ୍ତି", "ପ୍ରଶାନ୍ତ ସାହୁ", "ଲିପିକା ଦାସ", "ବିଶ୍ୱଜିତ ପଣ୍ଡା"], "ta": ["கவிதா முருகன்", "செந்தில் குமார்", "மீனா ராஜன்", "அருண் பாண்டியன்"], "te": ["లక్ష్మి రెడ్డి", "శ్రీనివాస్ రావు", "సుజాత నాయుడు", "రవి తేజ"], "kn": ["ಶ್ವೇತಾ ಗೌಡ", "ಮಂಜುನಾಥ್ ಹೆಗ್ಡೆ", "ಕಾವ್ಯಾ ರಾವ್", "ಸುರೇಶ್ ಶೆಟ್ಟಿ"], "ml": ["അനിത നായർ", "രാജേഷ് മേനോൻ", "ദിവ്യ പിള്ള", "സുനിൽ കുമാർ"]}, "digits": {"bn": "০১২৩৪৫৬৭৮৯", "hi": "०१२३४५६७८९", "mr": "०१२३४५६७८९", "gu": "૦૧૨૩૪૫૬૭૮૯", "pa": "੦੧੨੩੪੫੬੭੮੯", "or": "୦୧୨୩୪୫୬୭୮୯", "ta": "௦௧௨௩௪௫௬௭௮௯", "te": "౦౧౨౩౪౫౬౭౮౯", "kn": "೦೧೨೩೪೫೬೭೮೯", "ml": "൦൧൨൩൪൫൬൭൮൯"}, "instruction": "Write the final line as 'ANSWER: <number>'. If the records do not allow an answer, write 'ANSWER: NONE'."};

const RULES = {
  rate_km: { SL: 1, "3A": 3 },
  res_fee: { SL: 20, "3A": 40 },
  flat_cancel: { SL: 60, "3A": 180 },
  capacity: { SL: 40, "3A": 16 },
  tiers: [[48, 0], [12, 25], [4, 50]],
  senior_pct: 40,
  upi_fail: 10,
  slabs: [[100, 3], [300, 5], [null, 8]],
  fixed: 50,
  late_fee: 10,
  due_days: 10,
};

function rnext(st) {
  st.s = (st.s + 0x6d2b79f5) | 0;
  let t = Math.imul(st.s ^ (st.s >>> 15), 1 | st.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function rint(st, lo, hi) {
  return lo + Math.floor(rnext(st) * (hi - lo + 1));
}

function rpick(st, arr) {
  return arr[rint(st, 0, arr.length - 1)];
}

const idiv = (a, b) => Math.floor(a / b);

function refundAmount(r, cls, pax, fare, conc, hours) {
  const net = fare - conc;
  const flat = r.flat_cancel[cls] * pax;
  const t = r.tiers;
  let deduct;
  if (hours > t[0][0]) deduct = flat;
  else if (hours > t[1][0]) deduct = Math.max(flat, idiv(net * t[1][1], 100));
  else if (hours > t[2][0]) deduct = Math.max(flat, idiv(net * t[2][1], 100));
  else deduct = net;
  // Structural clause added by some policy shocks: a flat clerkage charge per passenger on every refund.
  return Math.max(0, net - deduct - (r.clerkage || 0) * pax);
}

function billAmount(r, units) {
  let total = 0;
  let prev = 0;
  for (const [cap, rate] of r.slabs) {
    const top = cap === null ? units : Math.min(units, cap);
    if (top > prev) total += (top - prev) * rate;
    if (cap === null || units <= cap) break;
    prev = cap;
  }
  return total + r.fixed;
}

function payableBill(r, amount, due, payDay) {
  // Structural clause added by some policy shocks: a rebate for paying well before the last day.
  const rebate = r.rebate && payDay <= due - r.rebate.days ? r.rebate.amount : 0;
  return Math.max(0, amount + r.late_fee * Math.max(0, payDay - due) - rebate);
}

export function billTariff(r) {
  return {slabs:r.slabs.map(row=>[...row]),fixed:r.fixed,late_fee:r.late_fee,rebate:r.rebate?{...r.rebate}:null};
}

function createWorld(seed, n = 24) {
  const w = {
    seed, day: 0, rng: { s: seed | 0 }, rules: JSON.parse(JSON.stringify(RULES)),
    bal: {}, total: 0, citizens: [], trains: [], bookings: [], bills: [], passbook: {},
    pnr: 4100000, billNo: 90000, nBookings: 0, nBills: 0, nUpi: 0,
  };
  for (let i = 0; i < n; i++) {
    const lang = DATA.langs[i % DATA.langs.length];
    const idx = rint(w.rng, 0, 3);
    const bal = 5000 + 500 * rint(w.rng, 0, 40);
    const acct = "C" + i;
    w.bal[acct] = bal;
    w.total += bal;
    w.citizens.push({ i, lang, name_idx: idx, acct, meter: 0, last_read: 0 });
    w.passbook[acct] = [[0, "opening", 0, bal, bal, ""]];
  }
  for (const [a, v] of [["RAIL", 0], ["EB", 0], ["@BANK", 1e8], ["@EMPLOYER", 1e8]]) {
    w.bal[a] = v;
    w.total += v;
  }
  for (let t = 0; t < 4; t++) {
    const dist = 200 + 50 * rint(w.rng, 0, 16);
    const dep = 3 + rint(w.rng, 0, 5);
    w.trains.push({ no: 12301 + 111 * t, dist, dep, sold: { SL: 0, "3A": 0 } });
  }
  return w;
}

function pay(w, src, dst, amt, kind, ref, dstKind) {
  if (amt < 0 || w.bal[src] < amt) throw new Error("ledger violation");
  if (!Number.isSafeInteger(amt) || !Object.hasOwn(w.bal, dst) || !Object.hasOwn(w.bal, src)) throw new Error("invalid transfer");
  if (w.life && amt) w.life.flows.push([src, dst, amt, kind, ref]);
  w.bal[src] -= amt;
  w.bal[dst] += amt;
  if (w.passbook[src]) w.passbook[src].push([w.day, kind, amt, 0, w.bal[src], ref]);
  if (w.passbook[dst]) w.passbook[dst].push([w.day, dstKind || kind, 0, amt, w.bal[dst], ref]);
}

function book(w, c, course = null) {
  const r = w.rules;
  const open = w.trains.filter((t) => t.dep > w.day);
  const t = course ? open.find(x=>x.no===course.train && x.dep===course.dep) : rpick(w.rng, open);
  if (!t) return;
  const cls = course ? "SL" : rnext(w.rng) < 0.7 ? "SL" : "3A";
  const pax = course ? 1 : 1 + rint(w.rng, 0, 3);
  const senior = !course && rnext(w.rng) < 0.2;
  const fare = t.dist * r.rate_km[cls] * pax;
  const conc = senior ? idiv(fare * r.senior_pct, 100) : 0;
  const fee = r.res_fee[cls] * pax;
  const total = fare - conc + fee;
  if (t.sold[cls] + pax > r.capacity[cls] || w.bal[c.acct] < total) return;
  if (w.life && w.bal[c.acct] - total < Math.max(c.reserve || 0, c.food <= 1 ? 500 : 150)) return;
  t.sold[cls] += pax;
  w.pnr += 1;
  w.nBookings += 1;
  w.bookings.push({ pnr: w.pnr, i: c.i, acct: c.acct, train: t.no, dist: t.dist, dep: t.dep, cls, pax, senior,
    fare, conc, fee, total, day: w.day, ...(course ? {course} : {}), status: "booked", hours: null, refund: null });
  pay(w, c.acct, "RAIL", total, "ticket", String(w.pnr));
}

function cancel(w, c) {
  const mine = w.bookings.filter((b) => b.i === c.i && b.status === "booked" && b.dep > w.day);
  if (!mine.length) return;
  const b = mine[0];
  const hours = (b.dep - w.day) * 24 - rint(w.rng, 0, 23);
  const refund = refundAmount(w.rules, b.cls, b.pax, b.fare, b.conc, hours);
  b.status = "cancelled";
  b.hours = hours;
  b.refund = refund;
  for (const t of w.trains) if (t.no === b.train) t.sold[b.cls] -= b.pax;
  if (refund > 0) pay(w, "RAIL", c.acct, refund, "refund", String(b.pnr));
}

export function upi(w, c, order = null) {
  const n = w.citizens.length;
  let j = order ? order.to : rint(w.rng, 0, n - 1);
  if (order && (j===c.i || !w.citizens[j] || !Number.isSafeInteger(order.amount) || order.amount<=0)) return false;
  if (j === c.i) j = (j + 1) % n;
  const amt = order ? order.amount : 50 * (1 + rint(w.rng, 0, 19));
  const fail = rnext(w.rng) < w.rules.upi_fail / 100;
  if (w.bal[c.acct] - amt < (order?.essential ? 0 : c.reserve || 0)) return false;
  w.nUpi += 1;
  const ref = "U" + w.nUpi + (order ? " " + order.purpose : "");
  if (fail) {
    pay(w, c.acct, "@BANK", amt, "upi_fail", ref);
    pay(w, "@BANK", c.acct, amt, "reversal", ref);
  } else {
    pay(w, c.acct, w.citizens[j].acct, amt, "upi_out", ref, "upi_in");
  }
  return !fail;
}

function stepDay(w, publish) {
  w.day += 1;
  const d = w.day;
  if (publish) publish(w);
  const r = w.rules;
  for (const tr of w.trains) {
    if (tr.dep === d) {
      if (w.life) w.life.departures.push({ no: tr.no, seats: tr.sold.SL + tr.sold["3A"] });
      for (const b of w.bookings) if (b.train === tr.no && b.status === "booked") {
        b.status = "travelled";
        if (b.course) {
          const m=w.citizens[b.i].mind;
          m.training={job:b.course.job,bonus:b.course.bonus,until:d+89,used:0,paid:b.total};
          w.life.events.push({kind:"rail",i:b.i,detail:"Completed "+b.course.job+" training on train "+tr.no+". Shift premium ₹"+b.course.bonus+" for 90 days."});
        }
      }
      tr.dep = d + 7;
      tr.sold = { SL: 0, "3A": 0 };
    }
  }
  if (d % 30 === 1) {
    if (w.bal["@EMPLOYER"] < 12000 * w.citizens.length) {
      for (const src of ["RAIL", "EB", "MARKET", "COUNCIL"]) {
        if (w.bal[src] > 2000000) pay(w, src, "@EMPLOYER", Math.floor(w.bal[src] / 2), "dividend", "");
      }
    }
    for (const c of w.citizens) {
      const salary = Math.min(w.bal["@EMPLOYER"], c.mind ? (c.mind.accrued||0) : (8000 + 1000 * (c.i % 5)));
      if (salary) pay(w, "@EMPLOYER", c.acct, salary, "salary", "");
      if (c.mind) c.mind.accrued=(c.mind.accrued||0)-salary;
    }
  }
  for (const c of w.citizens) {
    if (c.mind) {
      const trip=c.mind.decision?.trip;
      if(trip?.cancel) cancel(w,c);
      else if(trip) book(w,c,trip);
    } else {
      const x = rnext(w.rng);
      if (x < 0.15) book(w, c);
      else if (x < 0.22) cancel(w, c);
      else if (x < 0.4) upi(w, c);
    }
    c.meter += 2 + rint(w.rng, 0, 8);
  }
  if (d % 30 === 0) {
    for (const c of w.citizens) {
      const units = c.meter - c.last_read;
      c.last_read = c.meter;
      w.billNo += 1;
      w.nBills += 1;
      w.bills.push({ no: w.billNo, i: c.i, acct: c.acct, day: d, units, amount: billAmount(r, units),
        due: d + r.due_days, paid: null, ...(w.life ? {tariff: billTariff(r)} : {}) });
    }
  }
  for (const b of w.bills) {
    if (b.paid === null) {
      const home=w.citizens[b.i];
      const go = home.mind ? d>=b.due || w.bal[b.acct]>=home.reserve+b.amount : rnext(w.rng)<0.3 || d>=b.due+5;
      if (go) {
        const amt = payableBill(b.tariff || r, b.amount, b.due, d);
        if (w.bal[b.acct] >= amt) {
          pay(w, b.acct, "EB", amt, "bill", String(b.no));
          b.paid = d;
        }
      }
    }
  }
  w.bookings = w.bookings.filter((b) => b.status === "booked" || d - b.day <= 21);
  w.bills = w.bills.filter((b) => b.paid === null || d - b.day <= 60);
  for (const k of Object.keys(w.passbook)) {
    if (w.passbook[k].length > 40) w.passbook[k] = w.passbook[k].slice(-40);
  }
  return w;
}

function fnv1a(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
  }
  return JSON.stringify(value);
}

function digest(w) {
  return fnv1a(canonical({version: 4, ...w, rng: {s: w.rng.s >>> 0}}));
}

async function fingerprint(w) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(w)));
  return Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2,"0")).join("");
}

function auditWorld(w, previous = null) {
  const money_supply = Object.values(w.bal).reduce((a,b) => a+b,0);
  const checks = {
    money: money_supply === w.total && Object.values(w.bal).every(v => Number.isSafeInteger(v) && v >= 0),
    seats: w.trains.every(t => Object.keys(w.rules.capacity).every(cls =>
      t.sold[cls] >= 0 && t.sold[cls] <= w.rules.capacity[cls] &&
      t.sold[cls] === w.bookings.filter(b => b.status === "booked" && b.train === t.no && b.cls === cls && b.dep === t.dep).reduce((n,b) => n + b.pax,0))),
    meters: w.citizens.every(c => c.meter >= c.last_read && (!previous || c.meter >= previous[c.i])),
    timeline: w.bills.every(b => b.day <= w.day && (b.paid === null || b.paid <= w.day)) &&
      w.bookings.every(b => b.day <= w.day && (b.status !== "booked" || b.dep > w.day)),
    statements: w.citizens.every(c => {
      const lines = w.passbook[c.acct];
      return lines.at(-1)[4] === w.bal[c.acct] && lines.every(([d,,db,cr,bal],i) =>
        d <= w.day && (!i || (lines[i-1][0] <= d && lines[i-1][4]-db+cr === bal)));
    })
  };
  if (w.life) {
    const civic=w.life.community;
    if(civic) checks.community=civic.population===w.citizens.reduce((n,c)=>n+1+c.mind.family.length,0)
      && civic.population===w.citizens.length+civic.births-civic.deaths
      && civic.districts.every(d=>d.fund===w.bal[d.name] && w.citizens[d.leader]?.district===d.name);
    if(civic) {
      const wallets=w.citizens.flatMap(c=>c.mind.family.filter(x=>x.acct).map(x=>x.acct));
      checks.adults=(civic.adults==null || civic.adults===w.citizens.length+wallets.length) && new Set(wallets).size===wallets.length && wallets.every(a=>/^A[0-9]+$/.test(a) && Object.hasOwn(w.bal,a))
        && Object.keys(w.bal).filter(a=>/^A[0-9]+$/.test(a)).length===wallets.length;
    }
    const port=w.life.port;
    if(port) checks.trade=w.total===port.opening+port.net && (w.life.netImports||0)===port.food+port.bought-port.sold &&
      [port.bought,port.sold,port.net,port.contracts].every(Number.isSafeInteger) && port.bought>=0 && port.sold>=0;
    if(w.neighbours) {
      const towns=[w,...w.neighbours];
      const sum=f=>towns.reduce((s,t)=>s+f(t.life.port),0);
      checks.region=!!port && w.neighbours.every(t=>t.day===w.day && t.life.port && auditWorld(t).conserved) &&
        sum(p=>p.bought-p.sold)===0 && sum(p=>p.net)===0 &&
        towns.every(t=>t.life.port.orders.every(o=>o.portions && o.price>0 && towns.some(u=>u!==t && u.life.port.name===o.partner &&
          u.life.port.orders.some(v=>v.partner===t.life.port.name && v.portions===-o.portions && v.price===o.price))));
    }
    if(w.life.adjustment!=null) checks.settlements=w.life.adjustment===w.citizens.reduce((n,c)=>n+(c.adjustment||0),0);
    checks.food = w.life.stock >= 0 && w.citizens.every(c => c.food >= 0) &&
      w.life.produced + (w.life.netImports||0) === w.life.stock + w.life.eaten + w.citizens.reduce((a,c) => a+c.food,0);
  }
  return {money_supply, checks, conserved: Object.values(checks).every(Boolean)};
}

function fmt(n, lang, native) {
  const s = String(n);
  if (!native) return s;
  const d = DATA.digits[lang];
  return s.replace(/[0-9]/g, (c) => d[+c]);
}

const KIND_LABEL = { salary: "salary", upi_out: "transfer", upi_in: "received", upi_fail: "transfer",
  reversal: "reversal", ticket: "ticket", refund: "refund", bill: "bill" };

function acctDisplay(i) {
  return 10000000 + 7919 * i;
}

function ticketLines(p, r, L, f, lang) {
  const t = r.tiers;
  const flat = r.flat_cancel[p.cls];
  const tail = `${L.of_fare} / ₹${f(flat)} ${L.per_passenger} (${L.higher})`;
  return [
    `${L.ticket} — PNR ${f(p.pnr)}`,
    `${L.name}: ${p.ownerName}`,
    `${L.train}: ${f(p.train)} | ${L.cls}: ${p.cls} | ${L.distance}: ${f(p.dist)} km`,
    `${L.passengers}: ${f(p.pax)}`,
    `${L.fare_km}: ₹${f(r.rate_km[p.cls])}`,
    `${L.fare}: ₹${f(p.fare)}`,
    `${L.concession}: ₹${f(p.conc)}`,
    `${L.fee}: ₹${f(p.fee)}`,
    `${L.paid}: ₹${f(p.total)}`,
    `${L.departure}: ${L.day} ${f(p.dep)}`,
    "",
    `${L.rules} (${p.cls}):`,
    `  h > ${f(t[0][0])} ${L.hours}: ${L.deduct} ₹${f(flat)} ${L.per_passenger}`,
    `  ${f(t[1][0])} < h ≤ ${f(t[0][0])} ${L.hours}: ${L.deduct} ${f(t[1][1])}% ${tail}`,
    `  ${f(t[2][0])} < h ≤ ${f(t[1][0])} ${L.hours}: ${L.deduct} ${f(t[2][1])}% ${tail}`,
    `  h ≤ ${f(t[2][0])} ${L.hours}: ${L.no_refund}`,
    ...(r.clerkage ? [`  Clerkage: ₹${f(r.clerkage)} per passenger is deducted from every refund`] : []),
    `  ${L.nonrefundable}`,
  ];
}

// Up to three residents share a language (homes i, i+10, i+20). Each takes a different name from the
// language's list, chosen at display time so the random sequence mirrored by the Python kernel is untouched.
const nameIndex = c => (Math.floor(c.i / DATA.langs.length) + c.i % DATA.langs.length) % DATA.names[c.lang].length;
const ROMAN = {
  bn: ["Sumitra Das", "Arindam Ghosh", "Paramita Sen", "Rajib Mondal"],
  hi: ["Sunita Verma", "Rakesh Yadav", "Pooja Sharma", "Amit Gupta"],
  mr: ["Sneha Patil", "Ganesh Jadhav", "Priya Kulkarni", "Sandeep Shinde"],
  gu: ["Hetal Patel", "Jignesh Shah", "Nirali Desai", "Mitesh Pandya"],
  pa: ["Gurpreet Kaur", "Harjeet Singh", "Manpreet Kaur", "Balwinder Singh"],
  or: ["Sujata Mohanty", "Prashant Sahu", "Lipika Das", "Biswajit Panda"],
  ta: ["Kavitha Murugan", "Senthil Kumar", "Meena Rajan", "Arun Pandian"],
  te: ["Lakshmi Reddy", "Srinivas Rao", "Sujatha Naidu", "Ravi Teja"],
  kn: ["Shwetha Gowda", "Manjunath Hegde", "Kavya Rao", "Suresh Shetty"],
  ml: ["Anitha Nair", "Rajesh Menon", "Divya Pillai", "Sunil Kumar"]
};
const nameOf = c => DATA.names[c.lang][nameIndex(c)];
// Tickets, bills and passbooks print the holder's name in English, as Indian railways and banks do.
const romanOf = c => ROMAN[c.lang][nameIndex(c)];
const groupOf = kind => kind === "canary_refund" ? "refund" : kind;
function makeTask(w, force, salt = 0) {
  if (force === "water") return makeWater(w, salt);
  const st = { s: (w.seed * 31 + w.day * 2654435761 + salt * 40503) | 0 };
  const kind = force || ["refund","bill","balance","refund","bill","balance","canary_refund"][(w.day - 1) % 7];
  const lang = salt ? rpick(st, DATA.langs) : DATA.langs[(w.day-1)%10];
  const native = rnext(st) < 0.3;
  let r = w.rules;
  const type = groupOf(kind);
  let p, record;
  if (type === "refund") {
    const pool = w.bookings.filter(b => b.status === "booked" || b.status === "cancelled");
    if (!pool.length && w.life?.community) pool.push(...w.bookings.filter(b=>b.status==="travelled"));
    if (!pool.length) return null;
    const b = rpick(st, pool), t = r.tiers;
    let hours = b.status === "cancelled" && rnext(st) < 0.5 ? b.hours :
      Math.max(1, rpick(st, [t[0][0]+1,t[0][0],t[1][0]+1,t[1][0],t[2][0]+1,rint(st,1,96)]));
    if (kind === "refund" && !refundAmount(r,b.cls,b.pax,b.fare,b.conc,hours) && rnext(st) >= 0.03) hours = rint(st,t[2][0]+1,t[0][0]+48);
    const asked = kind === "canary_refund" ? w.pnr+1000+rint(st,1,999) : b.pnr;
    p = {...b, hours, asked};
    delete p.course;
    record = "PNR "+b.pnr;
  } else if (type === "bill") {
    if (!w.bills.length) return null;
    const b = rpick(st,w.bills);
    if(b.tariff) r = {...r,...b.tariff};
    p = {...b, payDay:b.paid !== null && rnext(st)<0.5 ? b.paid : rint(st,b.day,b.due+10)};
    delete p.tariff;
    record = "Bill "+b.no;
  } else {
    const pool = w.citizens.filter(c => w.passbook[c.acct].filter(l => l[1]!=="opening").length>=5);
    if (!pool.length) return null;
    const c = rpick(st,pool);
    const all = w.passbook[c.acct].filter(l => l[1]!=="opening");
    const win = all.slice(-rint(st,4,Math.min(8,all.length)));
    p = {i:c.i, win, opening:win[0][4]-win[0][3]+win[0][2]};
    record = "Account "+acctDisplay(c.i);
  }
  p.ownerName = romanOf(w.citizens[p.i]);
  return renderCase({kind, native, p, record, rules:r, citizen:p.i},lang);
}

function renderCase(spec, lang) {
  if (spec.kind === "water") return renderWater(spec, lang);
  const {kind, native, p, rules:r} = spec;
  const L = DATA.lex[lang], f = n => fmt(n,lang,native);
  const questionFor = (key, args) => DATA.questions[key][lang].replace(/\{(\w+)\}/g, (_,k) => f(args[k]));
  let lines, question, truth, steps, traps = [];
  if (groupOf(kind) === "refund") {
    lines = ticketLines(p,r,L,f,lang);
    question = questionFor("q_refund",{pnr:p.asked, h:p.hours});
    const net = p.fare-p.conc, flat = p.pax*r.flat_cancel[p.cls];
    const tier = r.tiers.find(([cut]) => p.hours>cut);
    const rate = tier ? tier[1] : 100, percent = idiv(net*rate,100);
    const refund = refundAmount(r,p.cls,p.pax,p.fare,p.conc,p.hours);
    truth = p.asked===p.pnr ? refund : "NONE";
    steps = truth === "NONE" ? ["Requested PNR "+p.asked+" differs from "+p.pnr+".","No matching ticket. Return NONE."] :
      ["Fare after concession = ₹"+net+". The ₹"+p.fee+" reservation fee is excluded.",
       p.hours+" hours → "+(tier ? rate ? rate+"% of ₹"+net+" = ₹"+percent+". Compare with ₹"+flat+" for "+p.pax+" passenger(s)." : "flat charge of ₹"+flat+"." : "no refund."),
       "₹"+net+" − ₹"+(net-refund)+" = ₹"+refund];
    traps = [[Math.max(0,net-flat),"Used only the flat charge"],[refund+p.fee,"Included the reservation fee"],[net,"Skipped the deduction"],[p.total,"Returned the entire payment"]];
  } else if (kind === "bill") {
    lines = [L.bill+" — "+L.bill_no+": "+f(p.no), L.name+": "+p.ownerName, L.day+": "+f(p.day), L.units+": "+f(p.units), L.slab+":"];
    let prev=0;
    steps=[];
    for (const [cap,rate] of r.slabs) {
      lines.push("  "+(cap===null ? "> "+f(prev) : f(prev+1)+"–"+f(cap))+" "+L.units+": ₹"+f(rate));
      const n = Math.max(0,Math.min(cap??p.units,p.units)-prev);
      if (n) steps.push(n+" units × ₹"+rate+" = ₹"+(n*rate));
      prev=cap;
    }
    lines.push(L.fixed+": ₹"+f(r.fixed),L.due+": "+f(p.due),L.late_fee+": ₹"+f(r.late_fee));
    if (r.rebate) lines.push("Early payment rebate: ₹"+f(r.rebate.amount)+" if paid at least "+f(r.rebate.days)+" days before the last day");
    question = questionFor("q_payable",{pday:p.payDay});
    const base = billAmount(r,p.units);
    truth = payableBill(r,base,p.due,p.payDay);
    const late = r.late_fee*Math.max(0,p.payDay-p.due), rebate = base+late-truth;
    steps.push("Fixed ₹"+r.fixed+" + late charge ₹"+late+(rebate ? " − rebate ₹"+rebate : "")+". Total ₹"+truth+".");
    traps = [[base,"Missed the late charge"],[truth-r.fixed,"Missed the fixed charge"],[p.units*r.slabs[0][1]+r.fixed,"Used the first slab throughout"]];
  } else {
    lines = [L.passbook+" — "+L.account+": "+f(acctDisplay(p.i)), L.name+": "+p.ownerName,L.opening+": ₹"+f(p.opening)];
    let debit=0,credit=0,reversed=0;
    for (const [d,k,db,cr] of p.win) {
      lines.push(L.day+" "+f(d)+" | "+L[KIND_LABEL[k] || (db?"transfer":"received")]+" | "+(db?L.debit:L.credit)+" ₹"+f(db||cr));
      debit+=db;
      credit+=cr;
      if (k==="reversal") reversed+=cr;
    }
    question = questionFor("q_balance",{acct:acctDisplay(p.i)});
    truth=p.opening+credit-debit;
    if (truth!==p.win.at(-1)[4]) throw Error("Passbook does not reconcile");
    steps=["Opening balance ₹"+p.opening, "Credits ₹"+credit+" − debits ₹"+debit, "Closing balance ₹"+truth];
    traps=[[truth-reversed,"Missed a reversal"],[p.opening+credit,"Ignored debits"],[p.opening-debit,"Ignored credits"]];
  }
  const document=lines.join("\n");
  return {...spec, lang, document, question, truth, steps, traps:traps.filter(([v]) => v!==truth),
    prompt:document+"\n\n"+question+"\n"+DATA.instruction};
}

function parseAnswer(text) {
  const lines=String(text??"").trim().split(/\r?\n/).map(l=>l.trim().replace(/^\*\*(ANSWER:.*?)\*\*$/,"$1"));
  const line=lines.at(-1);
  if (!line.startsWith("ANSWER:") || lines.filter(l=>l.startsWith("ANSWER:")).length!==1) return null;
  let p=line.slice(7).trim();
  if (/^NONE$/i.test(p)) return "NONE";
  for (const d of Object.values(DATA.digits)) p=p.replace(new RegExp("["+d+"]","g"), c=>String(d.indexOf(c)));
  const m=p.match(/^(?:₹|INR|Rs\.?)?\s*(-?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3}))\s*(?:\/-|\.)?$/i);
  if (!m) return null;
  const digits=m[1].replace(/,/g,"");
  return /^-?\d{1,15}$/.test(digits) ? Number(digits) : null;
}

// ---- Arrivals ----------------------------------------------------------------------------------
// A document type that appears in the middle of a run: the municipal water board starts billing on
// the day society.js announces it. The Python mirror never reaches this code, so parity is untouched.
// Water bills are bilingual, as many municipal bills are: the title is in the resident's language and
// the tariff is printed in English.
const WATER_RULES = { slabs: [[10, 6], [25, 11], [null, 17]], sewer_pct: 30, meter_rent: 20 };
const WATER_TITLE = { bn: "জলের বিল", hi: "पानी का बिल", mr: "पाणी बिल", gu: "પાણી બિલ", pa: "ਪਾਣੀ ਦਾ ਬਿੱਲ",
  or: "ଜଳ ବିଲ", ta: "குடிநீர் கட்டணம்", te: "నీటి బిల్లు", kn: "ನೀರಿನ ಬಿಲ್", ml: "വെള്ളക്കരം" };

function waterAmount(r, kl) {
  let water = 0, prev = 0;
  for (const [cap, rate] of r.slabs) {
    const top = cap === null ? kl : Math.min(kl, cap);
    if (top > prev) water += (top - prev) * rate;
    if (cap === null || kl <= cap) break;
    prev = cap;
  }
  return water + idiv(water * r.sewer_pct, 100) + r.meter_rent;
}

function makeWater(w, salt = 0) {
  if (!w.rules.water) return null;
  const st = { s: (w.seed * 131 + w.day * 2246822519 + salt * 3266489917) | 0 };
  const c = rpick(st, w.citizens);
  const lang = salt ? rpick(st, DATA.langs) : c.lang;
  const native = rnext(st) < 0.3;
  const p = { no: 70000 + w.day * 40 + c.i, i: c.i, day: w.day, kl: rint(st, 4, 48), ownerName: romanOf(c) };
  return renderCase({ kind: "water", native, p, record: "Water " + p.no, rules: w.rules, citizen: c.i }, lang);
}

function renderWater(spec, lang) {
  const { p, rules, native } = spec, r = rules.water, L = DATA.lex[lang], f = n => fmt(n, lang, native);
  const lines = [WATER_TITLE[lang] + " / Water bill — Consumer no: " + f(p.no), L.name + ": " + p.ownerName, L.day + ": " + f(p.day),
    "Water used: " + f(p.kl) + " kL", "Charge per kL:"];
  let prev = 0;
  for (const [cap, rate] of r.slabs) {
    lines.push("  " + (cap === null ? "> " + f(prev) : f(prev + 1) + "–" + f(cap)) + " kL: ₹" + f(rate));
    prev = cap;
  }
  lines.push("Sewerage charge: " + f(r.sewer_pct) + "% of the water charge (rounded down)", "Meter rent: ₹" + f(r.meter_rent));
  const document = lines.join("\n"), question = "How many rupees are payable on this water bill?";
  const truth = waterAmount(r, p.kl);
  return { ...spec, lang, document, question, truth, traps: [[truth - r.meter_rent, "Missed the meter rent"]].filter(([v]) => v !== truth),
    steps: ["Water charge by slab, sewerage " + r.sewer_pct + "% of it, plus meter rent ₹" + r.meter_rent + ". Total ₹" + truth + "."],
    prompt: document + "\n\n" + question + "\n" + DATA.instruction };
}

export {DATA,createWorld,stepDay,rint,rpick,pay,nameOf,romanOf,groupOf,digest,fingerprint,auditWorld,refundAmount,billAmount,payableBill,waterAmount,WATER_RULES,makeTask,renderCase,parseAnswer};
