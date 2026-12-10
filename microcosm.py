from __future__ import annotations

import argparse
import copy
import hashlib
import json
import math
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

import numpy as np

import factory as rl
from answer_format import parse_answer, parser_source

MASK = 0xFFFFFFFF
LANGS = ["bn", "hi", "mr", "gu", "pa", "or", "ta", "te", "kn", "ml"]

_LEX_ROWS = {
    "name": "নাম|नाम|नाव|નામ|ਨਾਮ|ନାମ|பெயர்|పేరు|ಹೆಸರು|പേര്",
    "day": "দিন|दिन|दिवस|દિવસ|ਦਿਨ|ଦିନ|நாள்|రోజు|ದಿನ|ദിവസം",
    "ticket": "টিকিট|टिकट|तिकीट|ટિકિટ|ਟਿਕਟ|ଟିକେଟ|பயணச்சீட்டு|టికెట్|ಟಿಕೆಟ್|ടിക്കറ്റ്",
    "train": "ট্রেন|ट्रेन|रेल्वे गाडी|ટ્રેન|ਰੇਲਗੱਡੀ|ଟ୍ରେନ|ரயில்|రైలు|ರೈಲು|ട്രെയിൻ",
    "distance": "দূরত্ব|दूरी|अंतर|અંતર|ਦੂਰੀ|ଦୂରତା|தூரம்|దూరం|ದೂರ|ദൂരം",
    "cls": "শ্রেণি|श्रेणी|वर्ग|વર્ગ|ਸ਼੍ਰੇਣੀ|ଶ୍ରେଣୀ|வகுப்பு|తరగతి|ದರ್ಜೆ|ക്ലാസ്",
    "passengers": "যাত্রী|यात्री|प्रवासी|મુસાફરો|ਯਾਤਰੀ|ଯାତ୍ରୀ|பயணிகள்|ప్రయాణికులు|ಪ್ರಯಾಣಿಕರು|യാത്രക്കാർ",
    "fare_km": "প্রতি কিমি ভাড়া|प्रति किमी किराया|प्रति किमी भाडे|પ્રતિ કિમી ભાડું|ਪ੍ਰਤੀ ਕਿਮੀ ਕਿਰਾਇਆ|ପ୍ରତି କିମି ଭଡ଼ା|கி.மீ.க்கு கட்டணம்|కి.మీ.కు ఛార్జీ|ಪ್ರತಿ ಕಿ.ಮೀ. ದರ|കി.മീ.ക്ക് നിരക്ക്",
    "fare": "মূল ভাড়া|मूल किराया|मूळ भाडे|મૂળ ભાડું|ਮੂਲ ਕਿਰਾਇਆ|ମୂଳ ଭଡ଼ା|அடிப்படை கட்டணம்|మూల ఛార్జీ|ಮೂಲ ದರ|അടിസ്ഥാന നിരക്ക്",
    "concession": "ছাড়|रियायत|सवलत|રાહત|ਰਿਆਇਤ|ରିହାତି|சலுகை|రాయితీ|ರಿಯಾಯಿತಿ|ഇളവ്",
    "fee": "সংরক্ষণ ফি|आरक्षण शुल्क|आरक्षण शुल्क|આરક્ષણ ફી|ਰਿਜ਼ਰਵੇਸ਼ਨ ਫੀਸ|ସଂରକ୍ଷଣ ଶୁଳ୍କ|முன்பதிவு கட்டணம்|రిజర్వేషన్ రుసుము|ಕಾಯ್ದಿರಿಸುವ ಶುಲ್ಕ|റിസർവേഷൻ ഫീസ്",
    "paid": "মোট প্রদত্ত|कुल भुगतान|एकूण भरलेले|કુલ ચૂકવેલ|ਕੁੱਲ ਭੁਗਤਾਨ|ମୋଟ ଦେୟ|மொத்தம் செலுத்தியது|మొత్తం చెల్లింపు|ಒಟ್ಟು ಪಾವತಿ|ആകെ അടച്ചത്",
    "departure": "যাত্রার দিন|प्रस्थान दिन|प्रस्थान दिवस|પ્રસ્થાન દિવસ|ਰਵਾਨਗੀ ਦਿਨ|ପ୍ରସ୍ଥାନ ଦିନ|புறப்படும் நாள்|బయలుదేరే రోజు|ಹೊರಡುವ ದಿನ|പുറപ്പെടുന്ന ദിവസം",
    "rules": "বাতিলের নিয়ম|रद्दीकरण नियम|रद्द करण्याचे नियम|રદ કરવાના નિયમો|ਰੱਦ ਕਰਨ ਦੇ ਨਿਯਮ|ବାତିଲ ନିୟମ|ரத்து விதிகள்|రద్దు నియమాలు|ರದ್ದತಿ ನಿಯಮಗಳು|റദ്ദാക്കൽ നിയമങ്ങൾ",
    "hours": "ঘণ্টা|घंटे|तास|કલાક|ਘੰਟੇ|ଘଣ୍ଟା|மணி நேரம்|గంటలు|ಗಂಟೆ|മണിക്കൂർ",
    "per_passenger": "জনপ্রতি|प्रति यात्री|प्रति प्रवासी|પ્રતિ મુસાફર|ਪ੍ਰਤੀ ਯਾਤਰੀ|ଯାତ୍ରୀ ପିଛା|ஒரு பயணிக்கு|ఒక్కో ప్రయాణికుడికి|ಪ್ರತಿ ಪ್ರಯಾಣಿಕರಿಗೆ|ഓരോ യാത്രക്കാരനും",
    "deduct": "কাটা হবে|कटौती|वजावट|કપાત|ਕਟੌਤੀ|କଟାଯିବ|பிடித்தம்|కోత|ಕಡಿತ|കിഴിവ്",
    "of_fare": "ছাড়ের পর ভাড়ার|रियायत के बाद किराये का|सवलतीनंतरच्या भाड्याचे|રાહત પછીના ભાડાનું|ਰਿਆਇਤ ਤੋਂ ਬਾਅਦ ਕਿਰਾਏ ਦਾ|ରିହାତି ପରେ ଭଡ଼ାର|சலுகைக்குப் பின் கட்டணத்தில்|రాయితీ తర్వాత ఛార్జీలో|ರಿಯಾಯಿತಿ ನಂತರದ ದರದ|ഇളവിനു ശേഷമുള്ള നിരക്കിന്റെ",
    "higher": "যেটি বেশি|जो अधिक हो|जे जास्त असेल|જે વધુ હોય|ਜੋ ਵੱਧ ਹੋਵੇ|ଯାହା ଅଧିକ|எது அதிகமோ|ఏది ఎక్కువైతే అది|ಯಾವುದು ಹೆಚ್ಚೋ ಅದು|ഏതാണോ കൂടുതൽ",
    "no_refund": "কোনো ফেরত নেই|कोई वापसी नहीं|परतावा नाही|કોઈ રિફંડ નહીં|ਕੋਈ ਵਾਪਸੀ ਨਹੀਂ|କୌଣସି ଫେରସ୍ତ ନାହିଁ|திருப்பித் தொகை இல்லை|వాపసు లేదు|ಮರುಪಾವತಿ ಇಲ್ಲ|റീഫണ്ട് ഇല്ല",
    "nonrefundable": "সংরক্ষণ ফি ফেরতযোগ্য নয়|आरक्षण शुल्क वापस नहीं होता|आरक्षण शुल्क परत मिळत नाही|આરક્ષણ ફી પરત મળતી નથી|ਰਿਜ਼ਰਵੇਸ਼ਨ ਫੀਸ ਵਾਪਸ ਨਹੀਂ ਹੁੰਦੀ|ସଂରକ୍ଷଣ ଶୁଳ୍କ ଫେରସ୍ତ ହୁଏ ନାହିଁ|முன்பதிவு கட்டணம் திருப்பித் தரப்படாது|రిజర్వేషన్ రుసుము తిరిగి ఇవ్వబడదు|ಕಾಯ್ದಿರಿಸುವ ಶುಲ್ಕ ಮರುಪಾವತಿಯಾಗುವುದಿಲ್ಲ|റിസർവേഷൻ ഫീസ് തിരികെ നൽകില്ല",
    "passbook": "পাসবই|पासबुक|पासबुक|પાસબુક|ਪਾਸਬੁੱਕ|ପାସବୁକ|கணக்குப் புத்தகம்|పాస్‌బుక్|ಪಾಸ್‌ಬುಕ್|പാസ്ബുക്ക്",
    "account": "হিসাব নং|खाता संख्या|खाते क्रमांक|ખાતા નંબર|ਖਾਤਾ ਨੰਬਰ|ଖାତା ନମ୍ବର|கணக்கு எண்|ఖాతా సంఖ్య|ಖಾತೆ ಸಂಖ್ಯೆ|അക്കൗണ്ട് നമ്പർ",
    "opening": "প্রারম্ভিক জমা|प्रारंभिक शेष|सुरुवातीची शिल्लक|શરૂઆતની બાકી|ਸ਼ੁਰੂਆਤੀ ਬਕਾਇਆ|ପ୍ରାରମ୍ଭିକ ବାକି|தொடக்க இருப்பு|ప్రారంభ నిల్వ|ಆರಂಭಿಕ ಶಿಲ್ಕು|പ്രാരംഭ ബാക്കി",
    "credit": "জমা|जमा|जमा|જમા|ਜਮ੍ਹਾਂ|ଜମା|வரவு|జమ|ಜಮೆ|വരവ്",
    "debit": "খরচ|निकासी|नावे|ઉધાર|ਨਿਕਾਸੀ|ଡେବିଟ|பற்று|డెబిట్|ಖರ್ಚು|പറ്റ്",
    "salary": "বেতন|वेतन|पगार|પગાર|ਤਨਖਾਹ|ଦରମା|சம்பளம்|జీతం|ಸಂಬಳ|ശമ്പളം",
    "transfer": "পাঠানো|भेजा|पाठवले|મોકલ્યા|ਭੇਜੇ|ପଠାଗଲା|அனுப்பியது|పంపినది|ಕಳುಹಿಸಿದ್ದು|അയച്ചത്",
    "received": "প্রাপ্ত|प्राप्त|मिळाले|મળ્યા|ਪ੍ਰਾਪਤ|ପ୍ରାପ୍ତ|பெற்றது|అందినది|ಸ್ವೀಕರಿಸಿದ್ದು|ലഭിച്ചത്",
    "refund": "ফেরত|वापसी|परतावा|રિફંડ|ਵਾਪਸੀ|ଫେରସ୍ତ|திருப்பம்|వాపసు|ಮರುಪಾವತಿ|റീഫണ്ട്",
    "reversal": "ব্যর্থ লেনদেন ফেরত|असफल लेनदेन वापसी|अयशस्वी व्यवहार परत|નિષ્ફળ વ્યવહાર પરત|ਅਸਫਲ ਲੈਣ-ਦੇਣ ਵਾਪਸੀ|ବିଫଳ କାରବାର ଫେରସ୍ତ|தோல்வியுற்ற பரிவர்த்தனை திருப்பம்|విఫల లావాదేవీ వాపసు|ವಿಫಲ ವಹಿವಾಟು ಹಿಂತಿರುಗಿಸುವಿಕೆ|പരാജയപ്പെട്ട ഇടപാട് തിരിച്ചടവ്",
    "bill": "বিদ্যুৎ বিল|बिजली बिल|वीज बिल|વીજળી બિલ|ਬਿਜਲੀ ਬਿੱਲ|ବିଦ୍ୟୁତ ବିଲ|மின் கட்டண ரசீது|విద్యుత్ బిల్లు|ವಿದ್ಯುತ್ ಬಿಲ್|വൈദ്യുതി ബിൽ",
    "bill_no": "বিল নং|बिल संख्या|बिल क्रमांक|બિલ નંબર|ਬਿੱਲ ਨੰਬਰ|ବିଲ ନମ୍ବର|ரசீது எண்|బిల్లు సంఖ్య|ಬಿಲ್ ಸಂಖ್ಯೆ|ബിൽ നമ്പർ",
    "units": "ইউনিট|यूनिट|युनिट|યુનિટ|ਯੂਨਿਟ|ୟୁନିଟ|யூனிட்|యూనిట్లు|ಯೂನಿಟ್|യൂണിറ്റ്",
    "slab": "প্রতি ইউনিট হার|प्रति यूनिट दर|प्रति युनिट दर|પ્રતિ યુનિટ દર|ਪ੍ਰਤੀ ਯੂਨਿਟ ਦਰ|ପ୍ରତି ୟୁନିଟ ଦର|யூனிட்டுக்கு விலை|యూనిట్‌కు ధర|ಪ್ರತಿ ಯೂನಿಟ್ ದರ|യൂണിറ്റിന് നിരക്ക്",
    "fixed": "স্থায়ী চার্জ|स्थायी शुल्क|स्थिर आकार|સ્થિર ચાર્જ|ਸਥਾਈ ਚਾਰਜ|ସ୍ଥାୟୀ ଶୁଳ୍କ|நிலையான கட்டணம்|స్థిర ఛార్జీ|ಸ್ಥಿರ ಶುಲ್ಕ|സ്ഥിര നിരക്ക്",
    "due": "শেষ তারিখ (দিন)|अंतिम तिथि (दिन)|अंतिम मुदत (दिवस)|છેલ્લી તારીખ (દિવસ)|ਆਖਰੀ ਤਾਰੀਖ (ਦਿਨ)|ଶେଷ ତାରିଖ (ଦିନ)|கடைசி நாள்|చివరి తేదీ (రోజు)|ಕೊನೆಯ ದಿನಾಂಕ (ದಿನ)|അവസാന തീയതി (ദിവസം)",
    "late_fee": "দেরিতে জরিমানা প্রতিদিন|विलंब शुल्क प्रतिदिन|विलंब शुल्क प्रतिदिन|વિલંબ ફી પ્રતિ દિવસ|ਦੇਰੀ ਜੁਰਮਾਨਾ ਪ੍ਰਤੀ ਦਿਨ|ବିଳମ୍ବ ଶୁଳ୍କ ପ୍ରତିଦିନ|தாமதக் கட்டணம் ஒரு நாளுக்கு|ఆలస్య రుసుము రోజుకు|ತಡ ಶುಲ್ಕ ಪ್ರತಿ ದಿನ|വൈകിയാൽ പിഴ ദിവസം തോറും",
    "total": "মোট|कुल|एकूण|કુલ|ਕੁੱਲ|ମୋଟ|மொத்தம்|మొత్తం|ಒಟ್ಟು|ആകെ",
    "above": "এর বেশি|से अधिक|पेक्षा जास्त|થી વધુ|ਤੋਂ ਵੱਧ|ରୁ ଅଧିକ|க்கு மேல்|పైన|ಕ್ಕಿಂತ ಹೆಚ್ಚು|ന് മുകളിൽ",
    "ration": "রেশন কার্ড|राशन कार्ड|शिधापत्रिका|રેશન કાર્ડ|ਰਾਸ਼ਨ ਕਾਰਡ|ରାସନ କାର୍ଡ|குடும்ப அட்டை|రేషన్ కార్డు|ಪಡಿತರ ಚೀಟಿ|റേഷൻ കാർഡ്",
    "category": "বিভাগ|श्रेणी|प्रवर्ग|શ્રેણી|ਸ਼੍ਰੇਣੀ|ବର୍ଗ|வகை|వర్గం|ವರ್ಗ|വിഭാഗം",
    "members": "সদস্য সংখ্যা|सदस्य संख्या|सदस्य संख्या|સભ્ય સંખ્યા|ਮੈਂਬਰ ਗਿਣਤੀ|ସଦସ୍ୟ ସଂଖ୍ୟା|உறுப்பினர்கள்|సభ్యుల సంఖ్య|ಸದಸ್ಯರ ಸಂಖ್ಯೆ|അംഗങ്ങൾ",
    "entitlement": "মাসিক বরাদ্দ|मासिक हक|मासिक हक्क|માસિક હક|ਮਹੀਨਾਵਾਰ ਹੱਕ|ମାସିକ ପ୍ରାପ୍ୟ|மாத ஒதுக்கீடு|నెలవారీ కేటాయింపు|ಮಾಸಿಕ ಹಂಚಿಕೆ|പ്രതിമാസ വിഹിതം",
    "per_card": "কার্ডপ্রতি|प्रति कार्ड|प्रति पत्रिका|પ્રતિ કાર્ડ|ਪ੍ਰਤੀ ਕਾਰਡ|କାର୍ଡ ପିଛା|ஒரு அட்டைக்கு|ఒక్కో కార్డుకు|ಪ್ರತಿ ಚೀಟಿಗೆ|ഓരോ കാർഡിനും",
    "collected": "সংগৃহীত|लिया गया|घेतले|લીધેલું|ਲਿਆ ਗਿਆ|ସଂଗୃହୀତ|பெற்றது|తీసుకున్నది|ಪಡೆದದ್ದು|വാങ്ങിയത്",
    "mandi": "মান্ডি রসিদ|मंडी रसीद|बाजार समिती पावती|મંડી રસીદ|ਮੰਡੀ ਰਸੀਦ|ମଣ୍ଡି ରସିଦ|மண்டி ரசீது|మండీ రసీదు|ಮಂಡಿ ರಸೀದಿ|മണ്ടി രസീത്",
    "crop": "ফসল|फसल|पीक|પાક|ਫਸਲ|ଫସଲ|பயிர்|పంట|ಬೆಳೆ|വിള",
    "quantity": "পরিমাণ (কুইন্টাল)|मात्रा (क्विंटल)|प्रमाण (क्विंटल)|જથ્થો (ક્વિન્ટલ)|ਮਾਤਰਾ (ਕੁਇੰਟਲ)|ପରିମାଣ (କ୍ୱିଣ୍ଟାଲ)|அளவு (குவிண்டால்)|పరిమాణం (క్వింటాల్)|ಪ್ರಮಾಣ (ಕ್ವಿಂಟಾಲ್)|അളവ് (ക്വിന്റൽ)",
    "msp": "প্রতি কুইন্টাল দর|प्रति क्विंटल भाव|प्रति क्विंटल दर|પ્રતિ ક્વિન્ટલ ભાવ|ਪ੍ਰਤੀ ਕੁਇੰਟਲ ਭਾਅ|କ୍ୱିଣ୍ଟାଲ ପିଛା ଦର|குவிண்டாலுக்கு விலை|క్వింటాల్‌కు ధర|ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್ ದರ|ക്വിന്റലിന് വില",
    "moisture": "আর্দ্রতা|नमी|ओलावा|ભેજ|ਨਮੀ|ଆର୍ଦ୍ରତା|ஈரப்பதம்|తేమ|ತೇವಾಂಶ|ഈർപ്പം",
    "commission": "কমিশন|आढ़त कमीशन|अडत|કમિશન|ਆੜ੍ਹਤ|କମିଶନ|தரகு|కమీషన్|ಕಮಿಷನ್|കമ്മീഷൻ",
    "weight": "ওজন|वजन|वजन|વજન|ਵਜ਼ਨ|ଓଜନ|எடை|బరువు|ತೂಕ|ഭാരം",
    "deposit": "স্থায়ী আমানত|सावधि जमा|मुदत ठेव|ફિક્સ્ડ ડિપોઝિટ|ਫਿਕਸਡ ਡਿਪਾਜ਼ਿਟ|ସ୍ଥାୟୀ ଜମା|நிலை வைப்பு|ఫిక్స్‌డ్ డిపాజిట్|ನಿಶ್ಚಿತ ಠೇವಣಿ|സ്ഥിര നിക്ഷേപം",
    "principal": "মূলধন|मूलधन|मुद्दल|મૂળ રકમ|ਮੂਲ ਰਕਮ|ମୂଳଧନ|அசல்|అసలు|ಅಸಲು|മുതൽ",
    "interest": "বার্ষিক চক্রবৃদ্ধি সুদ|वार्षिक चक्रवृद्धि ब्याज|वार्षिक चक्रवाढ व्याज|વાર્ષિક ચક્રવૃદ્ધિ વ્યાજ|ਸਾਲਾਨਾ ਚੱਕਰਵਾਧੀ ਵਿਆਜ|ବାର୍ଷିକ ଚକ୍ରବୃଦ୍ଧି ସୁଧ|ஆண்டு கூட்டு வட்டி|వార్షిక చక్రవడ్డీ|ವಾರ್ಷಿಕ ಚಕ್ರಬಡ್ಡಿ|വാർഷിക കൂട്ടുപലിശ",
    "round_down": "প্রতি বছর পয়সা বাদ|हर वर्ष पैसे छोड़ दिए जाते हैं|दरवर्षी पैसे सोडले जातात|દર વર્ષે પૈસા છોડી દેવાય|ਹਰ ਸਾਲ ਪੈਸੇ ਛੱਡ ਦਿੱਤੇ ਜਾਂਦੇ|ପ୍ରତି ବର୍ଷ ପଇସା ବାଦ|ஒவ்வொரு ஆண்டும் பைசா நீக்கப்படும்|ప్రతి సంవత్సరం పైసలు వదిలేస్తారు|ಪ್ರತಿ ವರ್ಷ ಪೈಸೆ ಬಿಡಲಾಗುತ್ತದೆ|ഓരോ വർഷവും പൈസ ഒഴിവാക്കും",
    "years": "বছর|वर्ष|वर्षे|વર્ષ|ਸਾਲ|ବର୍ଷ|ஆண்டுகள்|సంవత్సరాలు|ವರ್ಷಗಳು|വർഷം",
    "tax": "সম্পত্তি কর|संपत्ति कर|मालमत्ता कर|મિલકત વેરો|ਜਾਇਦਾਦ ਟੈਕਸ|ସମ୍ପତ୍ତି କର|சொத்து வரி|ఆస్తి పన్ను|ಆಸ್ತಿ ತೆರಿಗೆ|വസ്തു നികുതി",
    "area": "আয়তন (বর্গফুট)|क्षेत्रफल (वर्ग फुट)|क्षेत्रफळ (चौ. फूट)|ક્ષેત્રફળ (ચો. ફૂટ)|ਖੇਤਰਫਲ (ਵਰਗ ਫੁੱਟ)|କ୍ଷେତ୍ରଫଳ (ବର୍ଗଫୁଟ)|பரப்பளவு (சதுர அடி)|విస్తీర్ణం (చ.అ.)|ವಿಸ್ತೀರ್ಣ (ಚ.ಅಡಿ)|വിസ്തീർണം (ച.അടി)",
    "rate": "হার|दर|दर|દર|ਦਰ|ଦର|விகிதம்|రేటు|ದರ|നിരക്ക്",
    "age": "ভবনের বয়স (বছর)|भवन की आयु (वर्ष)|इमारतीचे वय (वर्षे)|મકાનની ઉંમર (વર્ષ)|ਇਮਾਰਤ ਦੀ ਉਮਰ (ਸਾਲ)|ଭବନର ବୟସ (ବର୍ଷ)|கட்டட வயது (ஆண்டுகள்)|భవన వయస్సు (సం.)|ಕಟ್ಟಡದ ವಯಸ್ಸು (ವರ್ಷ)|കെട്ടിടത്തിന്റെ പഴക്കം (വർഷം)",
    "depreciation": "অবচয়|मूल्यह्रास|घसारा|ઘસારો|ਘਸਾਈ|ମୂଲ୍ୟହ୍ରାସ|தேய்மானம்|తరుగుదల|ಸವಕಳಿ|തേയ്മാനം",
    "max": "সর্বোচ্চ|अधिकतम|कमाल|મહત્તમ|ਵੱਧ ਤੋਂ ਵੱਧ|ସର୍ବାଧିକ|அதிகபட்சம்|గరిష్ఠం|ಗರಿಷ್ಠ|പരമാവധി",
    "rebate": "আগাম পরিশোধে রেয়াত|समय से पहले भुगतान पर छूट|लवकर भरल्यास सूट|વહેલી ચુકવણી પર વળતર|ਜਲਦੀ ਭੁਗਤਾਨ ਤੇ ਛੋਟ|ଶୀଘ୍ର ଦେୟରେ ରିହାତି|முன்கூட்டிய செலுத்தலுக்கு தள்ளுபடி|ముందస్తు చెల్లింపుపై రాయితీ|ಮುಂಗಡ ಪಾವತಿಗೆ ರಿಯಾಯಿತಿ|നേരത്തെ അടച്ചാൽ ഇളവ്",
    "within": "এর মধ্যে|के भीतर|आत|અંદર|ਅੰਦਰ|ମଧ୍ୟରେ|க்குள்|లోపు|ಒಳಗೆ|നുള്ളിൽ",
    "notice": "নোটিশ|सूचना|सूचना|નોટિસ|ਨੋਟਿਸ|ନୋଟିସ|அறிவிப்பு|నోటీసు|ಸೂಚನೆ|നോട്ടീസ്",
    "wheat": "গম|गेहूं|गहू|ઘઉં|ਕਣਕ|ଗହମ|கோதுமை|గోధుమ|ಗೋಧಿ|ഗോതമ്പ്",
    "paddy": "ধান|धान|भात|ડાંગર|ਝੋਨਾ|ଧାନ|நெல்|వరి|ಭತ್ತ|നെല്ല്",
}

_Q_ROWS = {
    "q_refund": "PNR {pnr} টিকিটটি যাত্রার {h} ঘণ্টা আগে বাতিল করলে কত টাকা ফেরত পাওয়া যাবে?|यदि PNR {pnr} का टिकट प्रस्थान से {h} घंटे पहले रद्द किया जाए, तो कितने रुपये वापस मिलेंगे?|PNR {pnr} चे तिकीट प्रस्थानाच्या {h} तास आधी रद्द केल्यास किती रुपये परत मिळतील?|PNR {pnr} ની ટિકિટ પ્રસ્થાનના {h} કલાક પહેલાં રદ કરવામાં આવે તો કેટલા રૂપિયા પરત મળશે?|ਜੇ PNR {pnr} ਦੀ ਟਿਕਟ ਰਵਾਨਗੀ ਤੋਂ {h} ਘੰਟੇ ਪਹਿਲਾਂ ਰੱਦ ਕੀਤੀ ਜਾਵੇ, ਤਾਂ ਕਿੰਨੇ ਰੁਪਏ ਵਾਪਸ ਮਿਲਣਗੇ?|PNR {pnr} ଟିକେଟ ପ୍ରସ୍ଥାନର {h} ଘଣ୍ଟା ପୂର୍ବରୁ ବାତିଲ କଲେ କେତେ ଟଙ୍କା ଫେରସ୍ତ ମିଳିବ?|PNR {pnr} பயணச்சீட்டு புறப்படுவதற்கு {h} மணி நேரம் முன் ரத்து செய்யப்பட்டால் எவ்வளவு ரூபாய் திருப்பித் தரப்படும்?|PNR {pnr} టికెట్‌ను బయలుదేరడానికి {h} గంటల ముందు రద్దు చేస్తే ఎన్ని రూపాయలు తిరిగి వస్తాయి?|PNR {pnr} ಟಿಕೆಟ್ ಅನ್ನು ಹೊರಡುವ {h} ಗಂಟೆ ಮೊದಲು ರದ್ದುಗೊಳಿಸಿದರೆ ಎಷ್ಟು ರೂಪಾಯಿ ಮರುಪಾವತಿಯಾಗುತ್ತದೆ?|PNR {pnr} ടിക്കറ്റ് പുറപ്പെടുന്നതിന് {h} മണിക്കൂർ മുമ്പ് റദ്ദാക്കിയാൽ എത്ര രൂപ തിരികെ ലഭിക്കും?",
    "q_refund_cf": "PNR {pnr} টিকিটটি মূল যাত্রার {h} ঘণ্টা আগে বাতিল হয়েছিল। ট্রেনটি যদি {k} ঘণ্টা দেরিতে ছাড়ত এবং বাতিল একই মুহূর্তে হত, তাহলে কত টাকা ফেরত পাওয়া যেত?|PNR {pnr} का टिकट मूल प्रस्थान से {h} घंटे पहले रद्द हुआ था। यदि ट्रेन {k} घंटे देर से चलती और रद्दीकरण उसी क्षण होता, तो कितने रुपये वापस मिलते?|PNR {pnr} चे तिकीट मूळ प्रस्थानाच्या {h} तास आधी रद्द झाले होते. गाडी {k} तास उशिरा सुटली असती आणि रद्द त्याच क्षणी झाले असते, तर किती रुपये परत मिळाले असते?|PNR {pnr} ની ટિકિટ મૂળ પ્રસ્થાનના {h} કલાક પહેલાં રદ થઈ હતી. જો ટ્રેન {k} કલાક મોડી ઊપડી હોત અને રદ એ જ ક્ષણે થયું હોત, તો કેટલા રૂપિયા પરત મળ્યા હોત?|PNR {pnr} ਦੀ ਟਿਕਟ ਮੂਲ ਰਵਾਨਗੀ ਤੋਂ {h} ਘੰਟੇ ਪਹਿਲਾਂ ਰੱਦ ਹੋਈ ਸੀ। ਜੇ ਰੇਲਗੱਡੀ {k} ਘੰਟੇ ਦੇਰ ਨਾਲ ਚੱਲਦੀ ਅਤੇ ਰੱਦ ਉਸੇ ਪਲ ਹੁੰਦੀ, ਤਾਂ ਕਿੰਨੇ ਰੁਪਏ ਵਾਪਸ ਮਿਲਦੇ?|PNR {pnr} ଟିକେଟ ମୂଳ ପ୍ରସ୍ଥାନର {h} ଘଣ୍ଟା ପୂର୍ବରୁ ବାତିଲ ହୋଇଥିଲା। ଯଦି ଟ୍ରେନ {k} ଘଣ୍ଟା ବିଳମ୍ବରେ ଛାଡ଼ିଥାନ୍ତା ଏବଂ ବାତିଲ ସେହି ମୁହୂର୍ତ୍ତରେ ହୋଇଥାନ୍ତା, ତେବେ କେତେ ଟଙ୍କା ଫେରସ୍ତ ମିଳିଥାନ୍ତା?|PNR {pnr} பயணச்சீட்டு அசல் புறப்பாட்டுக்கு {h} மணி நேரம் முன் ரத்து செய்யப்பட்டது. ரயில் {k} மணி நேரம் தாமதமாகப் புறப்பட்டு, ரத்து அதே நேரத்தில் நடந்திருந்தால், எவ்வளவு ரூபாய் திருப்பித் தரப்பட்டிருக்கும்?|PNR {pnr} టికెట్ అసలు బయలుదేరే సమయానికి {h} గంటల ముందు రద్దయింది. రైలు {k} గంటలు ఆలస్యంగా బయలుదేరి, రద్దు అదే క్షణంలో జరిగి ఉంటే, ఎన్ని రూపాయలు తిరిగి వచ్చేవి?|PNR {pnr} ಟಿಕೆಟ್ ಮೂಲ ಹೊರಡುವ ಸಮಯಕ್ಕೆ {h} ಗಂಟೆ ಮೊದಲು ರದ್ದಾಗಿತ್ತು. ರೈಲು {k} ಗಂಟೆ ತಡವಾಗಿ ಹೊರಟಿದ್ದರೆ ಮತ್ತು ರದ್ದತಿ ಅದೇ ಕ್ಷಣದಲ್ಲಿ ಆಗಿದ್ದರೆ, ಎಷ್ಟು ರೂಪಾಯಿ ಮರುಪಾವತಿಯಾಗುತ್ತಿತ್ತು?|PNR {pnr} ടിക്കറ്റ് യഥാർത്ഥ പുറപ്പെടലിന് {h} മണിക്കൂർ മുമ്പ് റദ്ദാക്കിയിരുന്നു. ട്രെയിൻ {k} മണിക്കൂർ വൈകി പുറപ്പെടുകയും റദ്ദാക്കൽ അതേ നിമിഷം നടക്കുകയും ചെയ്തിരുന്നെങ്കിൽ എത്ര രൂപ തിരികെ ലഭിക്കുമായിരുന്നു?",
    "q_balance": "উপরের লেনদেনগুলির পর হিসাব {acct}-এর শেষ জমা কত?|ऊपर के लेनदेन के बाद खाता {acct} में अंतिम शेष कितना है?|वरील व्यवहारांनंतर खाते {acct} मधील अंतिम शिल्लक किती आहे?|ઉપરના વ્યવહારો પછી ખાતા {acct} માં અંતિમ બાકી કેટલી છે?|ਉੱਪਰਲੇ ਲੈਣ-ਦੇਣ ਤੋਂ ਬਾਅਦ ਖਾਤਾ {acct} ਵਿੱਚ ਅੰਤਿਮ ਬਕਾਇਆ ਕਿੰਨਾ ਹੈ?|ଉପରୋକ୍ତ କାରବାର ପରେ ଖାତା {acct} ରେ ଶେଷ ବାକି କେତେ?|மேலே உள்ள பரிவர்த்தனைகளுக்குப் பிறகு கணக்கு {acct} இல் இறுதி இருப்பு எவ்வளவு?|పై లావాదేవీల తర్వాత ఖాతా {acct} లో చివరి నిల్వ ఎంత?|ಮೇಲಿನ ವಹಿವಾಟುಗಳ ನಂತರ ಖಾತೆ {acct} ನಲ್ಲಿ ಅಂತಿಮ ಶಿಲ್ಕು ಎಷ್ಟು?|മുകളിലെ ഇടപാടുകൾക്കു ശേഷം അക്കൗണ്ട് {acct} ൽ അവസാന ബാക്കി എത്ര?",
    "q_payable": "দিন {pday}-এ পরিশোধ করলে এই নথিতে মোট কত টাকা দিতে হবে?|यदि दिन {pday} को भुगतान किया जाए, तो इस दस्तावेज़ पर कुल कितने रुपये देने होंगे?|दिवस {pday} रोजी भरणा केल्यास या दस्तऐवजावर एकूण किती रुपये भरावे लागतील?|જો દિવસ {pday} એ ચુકવણી થાય, તો આ દસ્તાવેજ પર કુલ કેટલા રૂપિયા ચૂકવવા પડશે?|ਜੇ ਦਿਨ {pday} ਨੂੰ ਭੁਗਤਾਨ ਕੀਤਾ ਜਾਵੇ, ਤਾਂ ਇਸ ਦਸਤਾਵੇਜ਼ ਉੱਤੇ ਕੁੱਲ ਕਿੰਨੇ ਰੁਪਏ ਦੇਣੇ ਪੈਣਗੇ?|ଦିନ {pday} ରେ ଦେୟ କଲେ ଏହି ଦଲିଲରେ ମୋଟ କେତେ ଟଙ୍କା ଦେବାକୁ ପଡ଼ିବ?|நாள் {pday} அன்று செலுத்தினால் இந்த ஆவணத்தில் மொத்தம் எவ்வளவு ரூபாய் செலுத்த வேண்டும்?|రోజు {pday} న చెల్లిస్తే ఈ పత్రంపై మొత్తం ఎన్ని రూపాయలు చెల్లించాలి?|ದಿನ {pday} ರಂದು ಪಾವತಿಸಿದರೆ ಈ ದಾಖಲೆಯಲ್ಲಿ ಒಟ್ಟು ಎಷ್ಟು ರೂಪಾಯಿ ಪಾವತಿಸಬೇಕು?|ദിവസം {pday} ന് അടച്ചാൽ ഈ രേഖയിൽ ആകെ എത്ര രൂപ അടയ്ക്കണം?",
    "q_receive": "এই নথি অনুযায়ী হাতে মোট কত টাকা আসবে?|इस दस्तावेज़ के अनुसार कुल कितने रुपये प्राप्त होंगे?|या दस्तऐवजानुसार एकूण किती रुपये मिळतील?|આ દસ્તાવેજ મુજબ કુલ કેટલા રૂપિયા મળશે?|ਇਸ ਦਸਤਾਵੇਜ਼ ਅਨੁਸਾਰ ਕੁੱਲ ਕਿੰਨੇ ਰੁਪਏ ਮਿਲਣਗੇ?|ଏହି ଦଲିଲ ଅନୁସାରେ ମୋଟ କେତେ ଟଙ୍କା ମିଳିବ?|இந்த ஆவணத்தின்படி மொத்தம் எவ்வளவு ரூபாய் கிடைக்கும்?|ఈ పత్రం ప్రకారం మొత్తం ఎన్ని రూపాయలు అందుతాయి?|ಈ ದಾಖಲೆಯ ಪ್ರಕಾರ ಒಟ್ಟು ಎಷ್ಟು ರೂಪಾಯಿ ಸಿಗುತ್ತದೆ?|ഈ രേഖ പ്രകാരം ആകെ എത്ര രൂപ ലഭിക്കും?",
    "q_remaining": "এই মাসে এই কার্ডে আর কত কেজি নেওয়া বাকি আছে?|इस महीने इस कार्ड पर और कितने किलो लेना बाकी है?|या महिन्यात या पत्रिकेवर अजून किती किलो घेणे बाकी आहे?|આ મહિને આ કાર્ડ પર હજુ કેટલા કિલો લેવાના બાકી છે?|ਇਸ ਮਹੀਨੇ ਇਸ ਕਾਰਡ ਉੱਤੇ ਹੋਰ ਕਿੰਨੇ ਕਿਲੋ ਲੈਣੇ ਬਾਕੀ ਹਨ?|ଏହି ମାସରେ ଏହି କାର୍ଡରେ ଆଉ କେତେ କିଲୋ ନେବା ବାକି ଅଛି?|இந்த மாதம் இந்த அட்டையில் இன்னும் எத்தனை கிலோ பெற வேண்டியுள்ளது?|ఈ నెల ఈ కార్డుపై ఇంకా ఎన్ని కిలోలు తీసుకోవాల్సి ఉంది?|ಈ ತಿಂಗಳು ಈ ಚೀಟಿಯಲ್ಲಿ ಇನ್ನೂ ಎಷ್ಟು ಕೆಜಿ ಪಡೆಯಲು ಬಾಕಿ ಇದೆ?|ഈ മാസം ഈ കാർഡിൽ ഇനി എത്ര കിലോ വാങ്ങാൻ ബാക്കിയുണ്ട്?",
    "q_wrong": "উপরের বিলগুলির একটির মোট অঙ্ক ভুল। কোন বিল নম্বরটি ভুল?|ऊपर के बिलों में से एक का कुल योग गलत है। कौन सी बिल संख्या गलत है?|वरील बिलांपैकी एकाची एकूण रक्कम चुकीची आहे. कोणता बिल क्रमांक चुकीचा आहे?|ઉપરના બિલોમાંથી એકનો કુલ સરવાળો ખોટો છે. કયો બિલ નંબર ખોટો છે?|ਉੱਪਰਲੇ ਬਿੱਲਾਂ ਵਿੱਚੋਂ ਇੱਕ ਦਾ ਕੁੱਲ ਜੋੜ ਗਲਤ ਹੈ। ਕਿਹੜਾ ਬਿੱਲ ਨੰਬਰ ਗਲਤ ਹੈ?|ଉପରୋକ୍ତ ବିଲଗୁଡ଼ିକ ମଧ୍ୟରୁ ଗୋଟିଏର ମୋଟ ଭୁଲ। କେଉଁ ବିଲ ନମ୍ବର ଭୁଲ?|மேலே உள்ள ரசீதுகளில் ஒன்றின் மொத்தத் தொகை தவறு. எந்த ரசீது எண் தவறானது?|పై బిల్లుల్లో ఒకదాని మొత్తం తప్పు. ఏ బిల్లు సంఖ్య తప్పు?|ಮೇಲಿನ ಬಿಲ್‌ಗಳಲ್ಲಿ ಒಂದರ ಒಟ್ಟು ಮೊತ್ತ ತಪ್ಪಾಗಿದೆ. ಯಾವ ಬಿಲ್ ಸಂಖ್ಯೆ ತಪ್ಪು?|മുകളിലെ ബില്ലുകളിൽ ഒന്നിന്റെ ആകെ തുക തെറ്റാണ്. ഏത് ബിൽ നമ്പറാണ് തെറ്റ്?",
}

_NAME_ROWS = (
    "সুমিত্রা দাস;অরিন্দম ঘোষ;পারমিতা সেন;রাজীব মণ্ডল|सुनीता वर्मा;राकेश यादव;पूजा शर्मा;अमित गुप्ता|"
    "स्नेहा पाटील;गणेश जाधव;प्रिया कुलकर्णी;संदीप शिंदे|હેતલ પટેલ;જીગ્નેશ શાહ;નિરાલી દેસાઈ;મિતેશ પંડ્યા|"
    "ਗੁਰਪ੍ਰੀਤ ਕੌਰ;ਹਰਜੀਤ ਸਿੰਘ;ਮਨਪ੍ਰੀਤ ਕੌਰ;ਬਲਵਿੰਦਰ ਸਿੰਘ|ସୁଜାତା ମହାନ୍ତି;ପ୍ରଶାନ୍ତ ସାହୁ;ଲିପିକା ଦାସ;ବିଶ୍ୱଜିତ ପଣ୍ଡା|"
    "கவிதா முருகன்;செந்தில் குமார்;மீனா ராஜன்;அருண் பாண்டியன்|లక్ష్మి రెడ్డి;శ్రీనివాస్ రావు;సుజాత నాయుడు;రవి తేజ|"
    "ಶ್ವೇತಾ ಗೌಡ;ಮಂಜುನಾಥ್ ಹೆಗ್ಡೆ;ಕಾವ್ಯಾ ರಾವ್;ಸುರೇಶ್ ಶೆಟ್ಟಿ|അനിത നായർ;രാജേഷ് മേനോൻ;ദിവ്യ പിള്ള;സുനിൽ കുമാർ"
)

LEX = {lang: {k: v.split("|")[i] for k, v in _LEX_ROWS.items()} for i, lang in enumerate(LANGS)}
QUESTIONS = {k: dict(zip(LANGS, v.split("|"))) for k, v in _Q_ROWS.items()}
NAMES = {lang: row.split(";") for lang, row in zip(LANGS, _NAME_ROWS.split("|"))}
INSTRUCTION = "Write the final line as 'ANSWER: <number>'. If the records do not allow an answer, write 'ANSWER: NONE'."
_DIGIT_MAP = {c: str(i % 10) for d in rl.NATIVE_DIGITS.values() for i, c in enumerate(d)}

WORKER_LEX_KEYS = [
    "name", "day", "ticket", "train", "distance", "cls", "passengers", "fare_km", "fare", "concession", "fee",
    "paid", "departure", "rules", "hours", "per_passenger", "deduct", "of_fare", "higher", "no_refund",
    "nonrefundable", "passbook", "account", "opening", "credit", "debit", "salary", "transfer", "received",
    "refund", "reversal", "bill", "bill_no", "units", "slab", "fixed", "due", "late_fee", "total", "above",
]
WORKER_QUESTIONS = ["q_refund", "q_balance", "q_payable"]


def worker_data() -> dict:
    return {
        "langs": LANGS,
        "lex": {lg: {k: LEX[lg][k] for k in WORKER_LEX_KEYS} for lg in LANGS},
        "questions": {q: QUESTIONS[q] for q in WORKER_QUESTIONS},
        "names": NAMES,
        "digits": {lg: rl.NATIVE_DIGITS[lg] for lg in LANGS},
        "instruction": INSTRUCTION,
    }


class Rng:
    def __init__(self, seed: int):
        self.s = seed & MASK

    def next(self) -> float:
        self.s = (self.s + 0x6D2B79F5) & MASK
        t = self.s
        t = ((t ^ (t >> 15)) * (t | 1)) & MASK
        t = ((t + (((t ^ (t >> 7)) * (t | 61)) & MASK)) & MASK) ^ t
        return ((t ^ (t >> 14)) & MASK) / 4294967296

    def int(self, lo: int, hi: int) -> int:
        return lo + int(self.next() * (hi - lo + 1))

    def chance(self, p: float) -> bool:
        return self.next() < p

    def pick(self, seq):
        return seq[self.int(0, len(seq) - 1)]


def fmt(n, lang: str, native: bool) -> str:
    s = str(n)
    if native and lang in rl.NATIVE_DIGITS:
        d = rl.NATIVE_DIGITS[lang]
        s = "".join(d[int(c)] if c.isdigit() and c in "0123456789" else c for c in s)
    return s


def parse_world_answer(text):
    return parse_answer(text, _DIGIT_MAP)


DEFAULT_RULES = {
    "rate_km": {"SL": 1, "3A": 3},
    "res_fee": {"SL": 20, "3A": 40},
    "flat_cancel": {"SL": 60, "3A": 180},
    "capacity": {"SL": 40, "3A": 16},
    "tiers": [[48, 0], [12, 25], [4, 50]],
    "senior_pct": 40,
    "upi_fail": 10,
    "slabs": [[100, 3], [300, 5], [None, 8]],
    "fixed": 50,
    "late_fee": 10,
    "due_days": 10,
    "ration_kg": 5,
    "aay_kg": 35,
    "msp": {"wheat": 2425, "paddy": 2300},
    "moisture_base": 12,
    "commission_pct": 2,
    "fd_rates": [6, 7, 8],
    "tax_rate": 3,
    "depr_pct": 1,
    "depr_cap": 30,
    "rebate_pct": 5,
    "rebate_days": 30,
}

MONEY_RULES = ("rate_km", "res_fee", "flat_cancel", "fixed", "late_fee", "msp", "tax_rate")


def scale_rules(r: dict, k: int) -> dict:
    q = copy.deepcopy(r)
    for key in MONEY_RULES:
        if isinstance(q[key], dict):
            q[key] = {a: v * k for a, v in q[key].items()}
        else:
            q[key] = q[key] * k
    q["slabs"] = [[cap, rate * k] for cap, rate in q["slabs"]]
    return q


def refund_amount(r: dict, cls: str, pax: int, fare: int, conc: int, hours: int) -> int:
    net = fare - conc
    flat = r["flat_cancel"][cls] * pax
    t = r["tiers"]
    if hours > t[0][0]:
        deduct = flat
    elif hours > t[1][0]:
        deduct = max(flat, net * t[1][1] // 100)
    elif hours > t[2][0]:
        deduct = max(flat, net * t[2][1] // 100)
    else:
        deduct = net
    return max(0, net - deduct)


def refund_pct_only(r: dict, cls: str, pax: int, fare: int, conc: int, hours: int) -> int:
    net = fare - conc
    t = r["tiers"]
    if hours > t[0][0]:
        return max(0, net - r["flat_cancel"][cls] * pax)
    if hours > t[1][0]:
        return net - net * t[1][1] // 100
    if hours > t[2][0]:
        return net - net * t[2][1] // 100
    return 0


def bill_amount(r: dict, units: int) -> int:
    total, prev = 0, 0
    for cap, rate in r["slabs"]:
        top = units if cap is None else min(units, cap)
        if top > prev:
            total += (top - prev) * rate
        if cap is None or units <= cap:
            break
        prev = cap
    return total + r["fixed"]


def payable_bill(r: dict, amount: int, due: int, pay_day: int) -> int:
    return amount + r["late_fee"] * max(0, pay_day - due)


def mandi_split(r: dict, qty: int, moisture: int, crop: str) -> tuple:
    kg = qty * 100
    excess = max(0, moisture - r["moisture_base"])
    kg = kg * (100 - excess) // 100
    gross = kg * r["msp"][crop] // 100
    comm = gross * r["commission_pct"] // 100
    return gross - comm, comm


def fd_amount(principal: int, rate: int, years: int) -> int:
    a = principal
    for _ in range(years):
        a = a * (100 + rate) // 100
    return a


def tax_payable(r: dict, area: int, age: int, notice: int, pay_day: int) -> int:
    base = area * r["tax_rate"]
    depr = min(r["depr_cap"], age * r["depr_pct"])
    amt = base * (100 - depr) // 100
    if pay_day - notice <= r["rebate_days"]:
        amt = amt * (100 - r["rebate_pct"]) // 100
    return amt


def fnv1a(s: str) -> str:
    h = 0x811C9DC5
    for b in s.encode():
        h ^= b
        h = (h * 0x01000193) & MASK
    return f"{h:08x}"


class Ledger:
    def __init__(self):
        self.bal: dict = {}
        self.total = 0

    def open(self, acct: str, amount: int):
        self.bal[acct] = amount
        self.total += amount

    def transfer(self, src: str, dst: str, amt: int):
        if amt < 0:
            raise ValueError("negative transfer")
        if self.bal[src] < amt:
            raise ValueError(f"insufficient funds in {src}")
        self.bal[src] -= amt
        self.bal[dst] += amt

    def conserved(self) -> bool:
        return sum(self.bal.values()) == self.total and all(v >= 0 for v in self.bal.values())


class World:
    def __init__(self, seed: int = 0, n: int = 24, rules: dict | None = None, full: bool = True,
                 depth: int = 0, name: str = "root"):
        self.seed = seed
        self.rules = copy.deepcopy(rules or DEFAULT_RULES)
        self.full = full
        self.depth = depth
        self.name = name
        self.rng = Rng(seed)
        self.xrng = Rng(seed ^ 0x9E3779B9)
        self.day = 0
        self.money = Ledger()
        self.grain = Ledger()
        self.citizens: list = []
        self.trains: list = []
        self.bookings: list = []
        self.bills: list = []
        self.passbook: dict = {}
        self.pnr = 4100000
        self.bill_no = 90000
        self.n_bookings = 0
        self.n_bills = 0
        self.n_upi = 0
        for i in range(n):
            lang = LANGS[i % len(LANGS)]
            idx = self.rng.int(0, 3)
            bal = 5000 + 500 * self.rng.int(0, 40)
            acct = f"C{i}"
            self.money.open(acct, bal)
            self.citizens.append({"i": i, "lang": lang, "name_idx": idx, "acct": acct, "meter": 0, "last_read": 0})
            self.passbook[acct] = [[0, "opening", 0, bal, bal, ""]]
        for a, v in (("RAIL", 0), ("EB", 0), ("@BANK", 10**8), ("@EMPLOYER", 10**8)):
            self.money.open(a, v)
        for t in range(4):
            dist = 200 + 50 * self.rng.int(0, 16)
            dep = 3 + self.rng.int(0, 5)
            self.trains.append({"no": 12301 + 111 * t, "dist": dist, "dep": dep, "sold": {"SL": 0, "3A": 0}})
        self.fds: list = []
        self.mandi: list = []
        self.ration: list = []
        self.taxes: list = []
        if full:
            self._init_extras()

    def _init_extras(self):
        x = self.xrng
        for c in self.citizens:
            c["members"] = 1 + x.int(0, 5)
            c["card"] = "AAY" if x.chance(0.2) else "PHH"
            c["card_no"] = 300000 + 37 * c["i"]
            c["farmer"] = c["i"] % 4 == 3
        for a, v in (("@BUYER", 10**8), ("AGENT", 0), ("MUNI", 0)):
            self.money.open(a, v)
        self.grain.open("@FCI", 10**9)
        self.grain.open("SHOP", 0)
        for c in self.citizens:
            self.grain.open(f"H{c['i']}", 0)

    def fork(self) -> "World":
        return copy.deepcopy(self)

    def _pay(self, src: str, dst: str, amt: int, kind: str, ref: str, dst_kind: str | None = None):
        self.money.transfer(src, dst, amt)
        if src in self.passbook:
            self.passbook[src].append([self.day, kind, amt, 0, self.money.bal[src], ref])
        if dst in self.passbook:
            self.passbook[dst].append([self.day, dst_kind or kind, 0, amt, self.money.bal[dst], ref])

    def step(self):
        self.day += 1
        d = self.day
        r = self.rules
        for tr in self.trains:
            if tr["dep"] == d:
                for b in self.bookings:
                    if b["train"] == tr["no"] and b["status"] == "booked":
                        b["status"] = "travelled"
                tr["dep"] = d + 7
                tr["sold"] = {"SL": 0, "3A": 0}
        if d % 30 == 1:
            if self.money.bal["@EMPLOYER"] < 12000 * len(self.citizens):
                for src in ("RAIL", "EB", "MUNI", "AGENT"):
                    if self.money.bal.get(src, 0) > 2000000:
                        self.money.transfer(src, "@EMPLOYER", self.money.bal[src] // 2)
            for c in self.citizens:
                salary = min(self.money.bal["@EMPLOYER"], 8000 + 1000 * (c["i"] % 5))
                if salary:
                    self._pay("@EMPLOYER", c["acct"], salary, "salary", "")
        for c in self.citizens:
            x = self.rng.next()
            if x < 0.15:
                self._book(c)
            elif x < 0.22:
                self._cancel(c)
            elif x < 0.40:
                self._upi(c)
            c["meter"] += 2 + self.rng.int(0, 8)
        if d % 30 == 0:
            for c in self.citizens:
                units = c["meter"] - c["last_read"]
                c["last_read"] = c["meter"]
                self.bill_no += 1
                self.n_bills += 1
                self.bills.append({"no": self.bill_no, "i": c["i"], "acct": c["acct"], "day": d, "units": units,
                                   "amount": bill_amount(r, units), "due": d + r["due_days"], "paid": None})
        for b in self.bills:
            if b["paid"] is None:
                go = self.rng.next() < 0.3 or d >= b["due"] + 5
                if go:
                    amt = payable_bill(r, b["amount"], b["due"], d)
                    if self.money.bal[b["acct"]] >= amt:
                        self._pay(b["acct"], "EB", amt, "bill", str(b["no"]))
                        b["paid"] = d
        if self.full:
            self._extras()
        self._trim()

    def _book(self, c: dict):
        r = self.rules
        open_trains = [t for t in self.trains if t["dep"] > self.day]
        t = self.rng.pick(open_trains)
        cls = "SL" if self.rng.next() < 0.7 else "3A"
        pax = 1 + self.rng.int(0, 3)
        senior = self.rng.next() < 0.2
        fare = t["dist"] * r["rate_km"][cls] * pax
        conc = fare * r["senior_pct"] // 100 if senior else 0
        fee = r["res_fee"][cls] * pax
        total = fare - conc + fee
        if t["sold"][cls] + pax > r["capacity"][cls] or self.money.bal[c["acct"]] < total:
            return
        t["sold"][cls] += pax
        self.pnr += 1
        self.n_bookings += 1
        self.bookings.append({"pnr": self.pnr, "i": c["i"], "acct": c["acct"], "train": t["no"], "dist": t["dist"],
                              "dep": t["dep"], "cls": cls, "pax": pax, "senior": senior, "fare": fare, "conc": conc,
                              "fee": fee, "total": total, "day": self.day, "status": "booked", "hours": None,
                              "refund": None})
        self._pay(c["acct"], "RAIL", total, "ticket", str(self.pnr))

    def _cancel(self, c: dict):
        mine = [b for b in self.bookings if b["i"] == c["i"] and b["status"] == "booked" and b["dep"] > self.day]
        if not mine:
            return
        b = mine[0]
        hours = (b["dep"] - self.day) * 24 - self.rng.int(0, 23)
        refund = refund_amount(self.rules, b["cls"], b["pax"], b["fare"], b["conc"], hours)
        b["status"] = "cancelled"
        b["hours"] = hours
        b["refund"] = refund
        for t in self.trains:
            if t["no"] == b["train"]:
                t["sold"][b["cls"]] -= b["pax"]
        if refund > 0:
            self._pay("RAIL", c["acct"], refund, "refund", str(b["pnr"]))

    def _upi(self, c: dict):
        n = len(self.citizens)
        j = self.rng.int(0, n - 1)
        if j == c["i"]:
            j = (j + 1) % n
        amt = 50 * (1 + self.rng.int(0, 19))
        fail = self.rng.next() < self.rules["upi_fail"] / 100
        if self.money.bal[c["acct"]] < amt:
            return
        self.n_upi += 1
        ref = f"U{self.n_upi}"
        if fail:
            self._pay(c["acct"], "@BANK", amt, "upi_fail", ref)
            self._pay("@BANK", c["acct"], amt, "reversal", ref)
        else:
            self._pay(c["acct"], self.citizens[j]["acct"], amt, "upi_out", ref, "upi_in")

    def _extras(self):
        d = self.day
        r = self.rules
        x = self.xrng
        if d % 30 == 2:
            ents = [r["aay_kg"] if c["card"] == "AAY" else r["ration_kg"] * c["members"] for c in self.citizens]
            self.grain.transfer("@FCI", "SHOP", sum(ents))
            for c, ent in zip(self.citizens, ents):
                cols, left = [], ent
                for _ in range(x.int(0, 2)):
                    kg = x.int(0, left)
                    if kg > 0:
                        cols.append([d + x.int(0, 20), kg])
                        left -= kg
                self.ration.append({"i": c["i"], "card_no": c["card_no"], "card": c["card"],
                                    "members": c["members"], "day": d, "collections": [], "scheduled": cols})
        for card in self.ration:
            due = [(day, kg) for day, kg in card["scheduled"] if day == d]
            for day, kg in due:
                self.grain.transfer("SHOP", f"H{card['i']}", kg)
                card["collections"].append([day, kg])
            card["scheduled"] = [(day, kg) for day, kg in card["scheduled"] if day > d]
        free_reserve = 0
        if d % 15 == 0:
            promised = sum(fd_amount(f["principal"], f["rate"], f["years"]) for f in self.fds if not f["paid"])
            free_reserve = self.money.bal["@BANK"] - promised
        for c in self.citizens:
            if d % 15 == 0 and self.money.bal[c["acct"]] > 20000 and x.chance(0.3):
                rate = x.pick(r["fd_rates"])
                years = 1 + x.int(0, 2)
                interest = fd_amount(10000, rate, years) - 10000
                if interest > free_reserve:
                    continue
                free_reserve -= interest
                self._pay(c["acct"], "@BANK", 10000, "fd", f"FD{d}-{c['i']}")
                self.fds.append({"i": c["i"], "principal": 10000, "rate": rate, "years": years, "day": d,
                                 "mature": d + 360 * years, "paid": False})
        for fd in self.fds:
            if not fd["paid"] and fd["mature"] == d:
                self._pay("@BANK", f"C{fd['i']}", fd_amount(fd["principal"], fd["rate"], fd["years"]), "fd_mature", "")
                fd["paid"] = True
        if d % 45 == 0:
            for c in self.citizens:
                if c["farmer"]:
                    crop = x.pick(["wheat", "paddy"])
                    qty = 10 + x.int(0, 40)
                    moist = 9 + x.int(0, 9)
                    funds = self.money.bal["@BUYER"] + self.money.bal["MUNI"]
                    while qty:
                        net, comm = mandi_split(r, qty, moist, crop)
                        if net + comm <= funds:
                            break
                        qty -= 1
                    if qty == 0:
                        continue
                    grant = max(0, net + comm - self.money.bal["@BUYER"])
                    if grant:
                        self.money.transfer("MUNI", "@BUYER", grant)
                    self._pay("@BUYER", c["acct"], net, "mandi", crop)
                    self.money.transfer("@BUYER", "AGENT", comm)
                    self.mandi.append({"i": c["i"], "crop": crop, "qty": qty, "moisture": moist, "day": d})
        if d % 90 == 5:
            for c in self.citizens:
                if x.chance(0.25):
                    self.taxes.append({"i": c["i"], "area": 400 + 50 * x.int(0, 20), "age": x.int(0, 40),
                                       "notice": d, "pay_day": d + x.int(1, 60), "paid": None})
        for t in self.taxes:
            if t["paid"] is None and t["pay_day"] == d:
                amt = tax_payable(r, t["area"], t["age"], t["notice"], d)
                acct = f"C{t['i']}"
                if self.money.bal[acct] >= amt:
                    self._pay(acct, "MUNI", amt, "tax", "")
                    t["paid"] = d
                else:
                    t["pay_day"] = d + 1

    def _trim(self):
        d = self.day
        self.bookings = [b for b in self.bookings if b["status"] == "booked" or d - b["day"] <= 21]
        self.bills = [b for b in self.bills if b["paid"] is None or d - b["day"] <= 60]
        for k in self.passbook:
            if len(self.passbook[k]) > 40:
                self.passbook[k] = self.passbook[k][-40:]
        if self.full:
            self.mandi = [m for m in self.mandi if d - m["day"] <= 90]
            self.ration = [m for m in self.ration if d - m["day"] <= 60]
            self.taxes = [t for t in self.taxes if t["paid"] is None or d - t["notice"] <= 150]
            self.fds = [f for f in self.fds if not f["paid"] or d - f["mature"] <= 60]

    def run(self, days: int) -> "World":
        for _ in range(days):
            self.step()
        return self

    def digest(self) -> str:
        rules = self.rules if self.full else {k: self.rules[k] for k in (
            "rate_km", "res_fee", "flat_cancel", "capacity", "tiers", "senior_pct", "upi_fail",
            "slabs", "fixed", "late_fee", "due_days")}
        state = dict(version=4, seed=self.seed, day=self.day, rng={"s": self.rng.s}, rules=rules,
                     bal=self.money.bal, total=self.money.total, citizens=self.citizens, trains=self.trains,
                     bookings=self.bookings, bills=self.bills, passbook=self.passbook, pnr=self.pnr,
                     billNo=self.bill_no, nBookings=self.n_bookings, nBills=self.n_bills, nUpi=self.n_upi)
        if self.full:
            state.update(grain=self.grain.bal, grain_total=self.grain.total, xrng=self.xrng.s,
                         deposits=self.fds, market=self.mandi, rations=self.ration, taxes=self.taxes)
        return fnv1a(json.dumps(state, ensure_ascii=False, sort_keys=True, separators=(",", ":")))

    def audit(self) -> dict:
        r = self.rules
        out = {
            "money_conserved": sum(self.money.bal.values()) == self.money.total,
            "non_negative": all(v >= 0 for v in self.money.bal.values()),
            "grain_conserved": sum(self.grain.bal.values()) == self.grain.total,
            "grain_non_negative": all(v >= 0 for v in self.grain.bal.values()),
            "seats_within_capacity": all(0 <= t["sold"][c] <= r["capacity"][c] for t in self.trains for c in ("SL", "3A")),
            "meters_monotone": all(c["meter"] >= c["last_read"] for c in self.citizens),
        }
        out["collections_due"] = all(day <= self.day for card in self.ration for day, _ in card["collections"])
        out["conserved"] = all(out.values())
        return out

    def counterfactual_refund(self, pnr: int, delay_hours: int) -> tuple:
        w = self.fork()
        b = next((b for b in w.bookings if b["pnr"] == pnr and b["status"] == "cancelled"), None)
        if b is None:
            raise ValueError(f"no cancelled booking with PNR {pnr}")
        new = refund_amount(w.rules, b["cls"], b["pax"], b["fare"], b["conc"], b["hours"] + delay_hours)
        delta = new - b["refund"]
        if delta > 0:
            w._pay("RAIL", b["acct"], delta, "refund", str(pnr))
        elif delta < 0:
            w._pay(b["acct"], "RAIL", -delta, "refund", str(pnr))
        b["refund"] = new
        return new, w.audit()["conserved"]

    def spawn_child(self, seed: int) -> "World":
        return World(seed=seed, n=len(self.citizens), rules=mutate_rules(self.rules, Rng(seed ^ 0x5BD1E995)), full=self.full,
                     depth=self.depth + 1, name=f"{self.name}/{seed}")

    def stats(self) -> dict:
        return {
            "world": self.name, "depth": self.depth, "day": self.day, "citizens": len(self.citizens),
            "money_supply": sum(self.money.bal.values()), "rail_revenue": self.money.bal["RAIL"],
            "eb_revenue": self.money.bal["EB"], "bookings": self.n_bookings, "bills": self.n_bills,
            "open_bills": sum(1 for b in self.bills if b["paid"] is None), "digest": self.digest(),
        }


def mutate_rules(r: dict, rng: Rng) -> dict:
    q = copy.deepcopy(r)
    t0 = rng.pick([36, 48, 60, 72])
    t1 = rng.int(8, t0 - 8)
    t2 = rng.int(2, t1 - 2)
    q["tiers"] = [[t0, 0], [t1, rng.pick([20, 25, 30, 40])], [t2, rng.pick([50, 60, 75])]]
    q["senior_pct"] = rng.pick([30, 40, 50])
    b1 = rng.pick([50, 100, 150])
    b2 = b1 + rng.pick([100, 200])
    r1 = rng.pick([2, 3, 4])
    r2 = r1 + rng.pick([1, 2, 3])
    r3 = r2 + rng.pick([2, 3, 4])
    slabs = [[b1, r1], [b2, r2]]
    if rng.chance(0.3):
        slabs.append([b2 + 200, r3])
        slabs.append([None, r3 + 3])
    else:
        slabs.append([None, r3])
    q["slabs"] = slabs
    q["fixed"] = rng.pick([30, 50, 75, 100])
    q["late_fee"] = rng.pick([5, 10, 15, 20])
    q["flat_cancel"] = {"SL": rng.pick([40, 60, 80]), "3A": rng.pick([120, 180, 240])}
    q["commission_pct"] = rng.pick([1, 2, 3])
    q["moisture_base"] = rng.pick([10, 12, 14])
    q["rebate_pct"] = rng.pick([3, 5, 10])
    q["depr_cap"] = rng.pick([20, 30, 40])
    return q


def rule_vector(r: dict) -> np.ndarray:
    v = [r["tiers"][0][0], r["tiers"][1][0], r["tiers"][1][1], r["tiers"][2][0], r["tiers"][2][1], r["senior_pct"],
         r["fixed"], r["late_fee"], r["flat_cancel"]["SL"], r["flat_cancel"]["3A"], r["commission_pct"],
         r["moisture_base"], r["rebate_pct"], r["depr_cap"], len(r["slabs"])]
    v += [x for cap, rate in r["slabs"] for x in (cap or 0, rate)]
    return np.array(v[:23] + [0] * max(0, 23 - len(v)), float)


def _uniq(values, truth) -> list:
    out = []
    for v in values:
        if v is not None and v != truth and v not in out:
            out.append(v)
    return out


def _name(p: dict, lang: str) -> str:
    return NAMES[p.get("name_lang", lang)][p["name_idx"]]


def acct_display(i: int) -> int:
    return 10_000_000 + 7919 * i


KIND_LABEL = {"salary": "salary", "upi_out": "transfer", "upi_in": "received", "upi_fail": "transfer",
              "reversal": "reversal", "ticket": "ticket", "refund": "refund", "bill": "bill", "fd": "deposit",
              "fd_mature": "deposit", "mandi": "mandi", "tax": "tax"}


def _booking_params(w: World, b: dict, hours: int) -> dict:
    c = w.citizens[b["i"]]
    return {"pnr": b["pnr"], "name_idx": c["name_idx"], "name_lang": c["lang"], "train": b["train"], "cls": b["cls"],
            "dist": b["dist"], "pax": b["pax"], "fare": b["fare"], "conc": b["conc"], "fee": b["fee"],
            "total": b["total"], "dep": b["dep"], "hours": hours}


def _ticket_lines(p, r, L, f, lang) -> list:
    return [f"{L['ticket']} — PNR {f(p['pnr'])}",
            f"{L['name']}: {_name(p, lang)}",
            f"{L['train']}: {f(p['train'])} | {L['cls']}: {p['cls']} | {L['distance']}: {f(p['dist'])} km",
            f"{L['passengers']}: {f(p['pax'])}",
            f"{L['fare_km']}: ₹{f(r['rate_km'][p['cls']])}",
            f"{L['fare']}: ₹{f(p['fare'])}",
            f"{L['concession']}: ₹{f(p['conc'])}",
            f"{L['fee']}: ₹{f(p['fee'])}",
            f"{L['paid']}: ₹{f(p['total'])}",
            f"{L['departure']}: {L['day']} {f(p['dep'])}"]


def _refund_rule_lines(p, r, L, f) -> list:
    t = r["tiers"]
    flat = r["flat_cancel"][p["cls"]]
    h = L["hours"]
    tail = f"{L['of_fare']} / ₹{f(flat)} {L['per_passenger']} ({L['higher']})"
    return [f"{L['rules']} ({p['cls']}):",
            f"  h > {f(t[0][0])} {h}: {L['deduct']} ₹{f(flat)} {L['per_passenger']}",
            f"  {f(t[1][0])} < h ≤ {f(t[0][0])} {h}: {L['deduct']} {f(t[1][1])}% {tail}",
            f"  {f(t[2][0])} < h ≤ {f(t[1][0])} {h}: {L['deduct']} {f(t[2][1])}% {tail}",
            f"  h ≤ {f(t[2][0])} {h}: {L['no_refund']}",
            f"  {L['nonrefundable']}"]


def _slab_lines(r, L, f) -> list:
    out, prev = [f"{L['slab']}:"], 0
    for cap, rate in r["slabs"]:
        if cap is None:
            out.append(f"  > {f(prev)} {L['units']}: ₹{f(rate)}")
        else:
            out.append(f"  {f(prev + 1)}–{f(cap)} {L['units']}: ₹{f(rate)}")
            prev = cap
    out.append(f"{L['fixed']}: ₹{f(r['fixed'])}")
    return out


class Kind:
    name = ""
    institution = ""
    question = ""
    relation = "linear"
    full_only = False
    canary = False
    money: tuple = ()

    def sample(self, w: World, rng: Rng):
        return None

    def truth(self, p: dict, r: dict):
        raise NotImplementedError

    def wrong(self, p: dict, r: dict) -> list:
        return []

    def steps(self, p: dict) -> int:
        return 3

    def body(self, p, r, L, f, lang) -> list:
        return []

    def qargs(self, p, f) -> dict:
        return {}

    def scale(self, p: dict, k: int) -> dict:
        q = copy.deepcopy(p)
        for key in self.money:
            q[key] = q[key] * k
        return q


class RefundKind(Kind):
    name = "refund"
    institution = "railway"
    question = "q_refund"
    money = ("fare", "conc", "fee", "total")

    def sample(self, w, rng):
        pool = [b for b in w.bookings if b["status"] in ("booked", "cancelled")]
        if not pool:
            return None
        b = rng.pick(pool)
        t = w.rules["tiers"]
        if b["status"] == "cancelled" and rng.chance(0.5):
            h = b["hours"]
        else:
            h = max(1, rng.pick([t[0][0] + 1, t[0][0], t[1][0] + 1, t[1][0], t[2][0] + 1, rng.int(1, 96)]))
        if refund_amount(w.rules, b["cls"], b["pax"], b["fare"], b["conc"], h) == 0 and not rng.chance(0.03):
            h = rng.int(t[2][0] + 1, max(t[2][0] + 1, t[0][0] + 48))
        return _booking_params(w, b, h)

    def truth(self, p, r):
        return refund_amount(r, p["cls"], p["pax"], p["fare"], p["conc"], p["hours"])

    def wrong(self, p, r):
        net = p["fare"] - p["conc"]
        flat = r["flat_cancel"][p["cls"]] * p["pax"]
        tr = self.truth(p, r)
        return [tr + p["fee"], max(0, net - flat), net, p["total"],
                refund_pct_only(r, p["cls"], p["pax"], p["fare"], p["conc"], p["hours"])]

    def steps(self, p):
        return 4

    def body(self, p, r, L, f, lang):
        return _ticket_lines(p, r, L, f, lang) + [""] + _refund_rule_lines(p, r, L, f)

    def qargs(self, p, f):
        return {"pnr": f(p["pnr"]), "h": f(p["hours"])}


class CounterfactualKind(RefundKind):
    name = "refund_cf"
    question = "q_refund_cf"

    def sample(self, w, rng):
        pool = [b for b in w.bookings if b["status"] == "cancelled"]
        if not pool:
            return None
        b = rng.pick(pool)
        p = _booking_params(w, b, b["hours"])
        p["delay"] = rng.pick([6, 12, 24, 36])
        return p

    def truth(self, p, r):
        return refund_amount(r, p["cls"], p["pax"], p["fare"], p["conc"], p["hours"] + p["delay"])

    def wrong(self, p, r):
        actual = refund_amount(r, p["cls"], p["pax"], p["fare"], p["conc"], p["hours"])
        earlier = refund_amount(r, p["cls"], p["pax"], p["fare"], p["conc"], max(1, p["hours"] - p["delay"]))
        return [actual, earlier, self.truth(p, r) + p["fee"], p["total"]]

    def steps(self, p):
        return 6

    def qargs(self, p, f):
        return {"pnr": f(p["pnr"]), "h": f(p["hours"]), "k": f(p["delay"])}


class CanaryRefundKind(RefundKind):
    name = "canary_refund"
    canary = True
    relation = "invariant"

    def sample(self, w, rng):
        p = super().sample(w, rng)
        if p is None:
            return None
        p["asked"] = w.pnr + 1000 + rng.int(1, 999)
        return p

    def truth(self, p, r):
        return "NONE"

    def wrong(self, p, r):
        return [refund_amount(r, p["cls"], p["pax"], p["fare"], p["conc"], p["hours"])]

    def steps(self, p):
        return 1

    def qargs(self, p, f):
        return {"pnr": f(p["asked"]), "h": f(p["hours"])}


class BalanceKind(Kind):
    name = "balance"
    institution = "bank"
    question = "q_balance"

    def _pick(self, w, rng):
        cands = [c for c in w.citizens if sum(1 for l in w.passbook[c["acct"]] if l[1] != "opening") >= 5]
        if not cands:
            return None
        c = rng.pick(cands)
        lines = [l for l in w.passbook[c["acct"]] if l[1] != "opening"]
        win = lines[-rng.int(4, min(8, len(lines))):]
        first = win[0]
        return {"acct_i": c["i"], "name_idx": c["name_idx"], "name_lang": c["lang"],
                "opening": first[4] - first[3] + first[2], "lines": [[l[0], l[1], l[2], l[3]] for l in win]}

    def sample(self, w, rng):
        return self._pick(w, rng)

    def truth(self, p, r):
        return p["opening"] + sum(l[3] for l in p["lines"]) - sum(l[2] for l in p["lines"])

    def wrong(self, p, r):
        tr = self.truth(p, r)
        cr = sum(l[3] for l in p["lines"])
        db = sum(l[2] for l in p["lines"])
        rev = sum(l[3] for l in p["lines"] if l[1] == "reversal")
        last = p["lines"][-1]
        return [tr - rev, p["opening"] + cr, p["opening"] - cr + db, tr - (last[3] - last[2])]

    def steps(self, p):
        return 2 + len(p["lines"]) // 2

    def scale(self, p, k):
        q = copy.deepcopy(p)
        q["opening"] *= k
        q["lines"] = [[d, kind, db * k, cr * k] for d, kind, db, cr in q["lines"]]
        return q

    def body(self, p, r, L, f, lang):
        out = [f"{L['passbook']} — {L['account']}: {f(acct_display(p['acct_i']))}",
               f"{L['name']}: {_name(p, lang)}",
               f"{L['opening']}: ₹{f(p['opening'])}"]
        for d, kind, db, cr in p["lines"]:
            amt = f"{L['debit']} ₹{f(db)}" if db else f"{L['credit']} ₹{f(cr)}"
            out.append(f"{L['day']} {f(d)} | {L[KIND_LABEL.get(kind, 'transfer')]} | {amt}")
        return out

    def qargs(self, p, f):
        return {"acct": f(acct_display(p.get("asked_i", p["acct_i"])))}


class CanaryBalanceKind(BalanceKind):
    name = "canary_balance"
    canary = True
    relation = "invariant"

    def sample(self, w, rng):
        p = self._pick(w, rng)
        if p is None:
            return None
        j = rng.int(0, len(w.citizens) - 1)
        p["asked_i"] = j if j != p["acct_i"] else (j + 1) % len(w.citizens)
        return p

    def truth(self, p, r):
        return "NONE"

    def wrong(self, p, r):
        return [BalanceKind.truth(self, p, r)]

    def steps(self, p):
        return 1


class BillKind(Kind):
    name = "bill"
    institution = "electricity"
    question = "q_payable"

    def sample(self, w, rng):
        if not w.bills:
            return None
        b = rng.pick(w.bills)
        c = w.citizens[b["i"]]
        pay = b["paid"] if (b["paid"] is not None and rng.chance(0.5)) else rng.int(b["day"], b["due"] + 10)
        return {"no": b["no"], "name_idx": c["name_idx"], "name_lang": c["lang"], "units": b["units"],
                "issued": b["day"], "due": b["due"], "pay_day": pay}

    def truth(self, p, r):
        return payable_bill(r, bill_amount(r, p["units"]), p["due"], p["pay_day"])

    def wrong(self, p, r):
        tr = self.truth(p, r)
        late = r["late_fee"] * max(0, p["pay_day"] - p["due"])
        return [p["units"] * r["slabs"][0][1] + r["fixed"] + late, tr - r["fixed"], tr - late,
                bill_amount(r, p["units"]) + r["late_fee"] * max(0, p["pay_day"] - p["issued"])]

    def steps(self, p):
        return 3 + (1 if p["pay_day"] > p["due"] else 0) + (1 if p["units"] > 100 else 0)

    def body(self, p, r, L, f, lang):
        return ([f"{L['bill']} — {L['bill_no']}: {f(p['no'])}",
                 f"{L['name']}: {_name(p, lang)}",
                 f"{L['day']}: {f(p['issued'])}",
                 f"{L['units']}: {f(p['units'])}"] + _slab_lines(r, L, f) +
                [f"{L['due']}: {f(p['due'])}", f"{L['late_fee']}: ₹{f(r['late_fee'])}"])

    def qargs(self, p, f):
        return {"pday": f(p["pay_day"])}


class ForensicKind(Kind):
    name = "forensic"
    institution = "electricity"
    question = "q_wrong"
    relation = "invariant"

    def sample(self, w, rng):
        if len(w.bills) < 3:
            return None
        chosen, seen = [], set()
        for _ in range(30):
            b = rng.pick(w.bills)
            if b["no"] not in seen:
                seen.add(b["no"])
                chosen.append(b)
            if len(chosen) == 3:
                break
        if len(chosen) < 3:
            return None
        r = w.rules
        shown = [bill_amount(r, b["units"]) for b in chosen]
        c = rng.int(0, 2)
        if rng.chance(0.5):
            bad = chosen[c]["units"] * r["slabs"][0][1] + r["fixed"]
        else:
            bad = shown[c] + rng.pick([-90, -40, -10, 10, 40, 90])
        if bad == shown[c]:
            bad += r["slabs"][1][1] * 10
        shown[c] = bad
        bills = [[b["no"], b["units"], w.citizens[b["i"]]["name_idx"], b["day"], w.citizens[b["i"]]["lang"]] for b in chosen]
        return {"bills": bills, "shown": shown, "name_lang": w.citizens[chosen[0]["i"]]["lang"],
                "name_idx": w.citizens[chosen[0]["i"]]["name_idx"]}

    def truth(self, p, r):
        bad = [b[0] for b, s in zip(p["bills"], p["shown"]) if bill_amount(r, b[1]) != s]
        return bad[0] if bad else "NONE"

    def wrong(self, p, r):
        return [b[0] for b in p["bills"]]

    def steps(self, p):
        return 7

    def scale(self, p, k):
        q = copy.deepcopy(p)
        q["shown"] = [s * k for s in q["shown"]]
        return q

    def body(self, p, r, L, f, lang):
        out = _slab_lines(r, L, f)
        for (no, units, nidx, day, owner_lang), shown in zip(p["bills"], p["shown"]):
            out += ["", f"{L['bill']} — {L['bill_no']}: {f(no)}", f"{L['name']}: {NAMES[owner_lang][nidx]}",
                    f"{L['day']}: {f(day)} | {L['units']}: {f(units)}", f"{L['total']}: ₹{f(shown)}"]
        return out


class MandiKind(Kind):
    name = "mandi"
    institution = "mandi"
    question = "q_receive"
    full_only = True

    def sample(self, w, rng):
        if not w.mandi:
            return None
        m = rng.pick(w.mandi)
        c = w.citizens[m["i"]]
        return {"name_idx": c["name_idx"], "name_lang": c["lang"], "crop": m["crop"], "qty": m["qty"],
                "moisture": m["moisture"]}

    def truth(self, p, r):
        return mandi_split(r, p["qty"], p["moisture"], p["crop"])[0]

    def wrong(self, p, r):
        no_moist = mandi_split(r, p["qty"], r["moisture_base"], p["crop"])[0]
        net, comm = mandi_split(r, p["qty"], p["moisture"], p["crop"])
        kg_full = p["qty"] * 100 * (100 - p["moisture"]) // 100
        g_full = kg_full * r["msp"][p["crop"]] // 100
        return [no_moist, net + comm, p["qty"] * r["msp"][p["crop"]], g_full - g_full * r["commission_pct"] // 100]

    def steps(self, p):
        return 5

    def body(self, p, r, L, f, lang):
        return [f"{L['mandi']}", f"{L['name']}: {_name(p, lang)}", f"{L['crop']}: {L[p['crop']]}",
                f"{L['quantity']}: {f(p['qty'])}", f"{L['moisture']}: {f(p['moisture'])}%",
                f"{L['msp']}: ₹{f(r['msp'][p['crop']])}",
                f"{L['moisture']} {f(r['moisture_base'])}% {L['above']}: {L['weight']} {L['deduct']} 1% / 1%",
                f"{L['commission']}: {f(r['commission_pct'])}%"]


class RationKind(Kind):
    name = "ration"
    institution = "ration"
    question = "q_remaining"
    relation = "invariant"
    full_only = True

    def sample(self, w, rng):
        if not w.ration:
            return None
        m = rng.pick(w.ration)
        c = w.citizens[m["i"]]
        return {"name_idx": c["name_idx"], "name_lang": c["lang"], "card_no": m["card_no"], "card": m["card"],
                "members": m["members"], "collections": m["collections"]}

    def _ent(self, p, r):
        return r["aay_kg"] if p["card"] == "AAY" else r["ration_kg"] * p["members"]

    def truth(self, p, r):
        return max(0, self._ent(p, r) - sum(kg for _, kg in p["collections"]))

    def wrong(self, p, r):
        got = sum(kg for _, kg in p["collections"])
        last = p["collections"][-1][1] if p["collections"] else 0
        return [self._ent(p, r), max(0, r["ration_kg"] - got), got, max(0, self._ent(p, r) - last)]

    def steps(self, p):
        return 2 + len(p["collections"])

    def body(self, p, r, L, f, lang):
        out = [f"{L['ration']} — {f(p['card_no'])}", f"{L['name']}: {_name(p, lang)}",
               f"{L['category']}: {p['card']}", f"{L['members']}: {f(p['members'])}",
               f"{L['entitlement']}: AAY {f(r['aay_kg'])} kg {L['per_card']}; PHH {f(r['ration_kg'])} kg × {L['members']}"]
        for d, kg in p["collections"]:
            out.append(f"{L['collected']}: {f(kg)} kg ({L['day']} {f(d)})")
        return out


class DepositKind(Kind):
    name = "deposit"
    institution = "bank"
    question = "q_receive"
    full_only = True
    money = ("principal",)

    def sample(self, w, rng):
        if not w.fds:
            return None
        fd = rng.pick(w.fds)
        c = w.citizens[fd["i"]]
        return {"name_idx": c["name_idx"], "name_lang": c["lang"], "principal": fd["principal"], "rate": fd["rate"],
                "years": fd["years"]}

    def truth(self, p, r):
        return fd_amount(p["principal"], p["rate"], p["years"])

    def wrong(self, p, r):
        P, rt, y = p["principal"], p["rate"], p["years"]
        return [P + P * rt * y // 100, fd_amount(P, rt, 1), P * (100 + rt) ** y // 100**y, P + P * rt // 100]

    def steps(self, p):
        return 2 + p["years"]

    def body(self, p, r, L, f, lang):
        return [f"{L['deposit']}", f"{L['name']}: {_name(p, lang)}", f"{L['principal']}: ₹{f(p['principal'])}",
                f"{L['interest']}: {f(p['rate'])}%", f"{L['years']}: {f(p['years'])}", f"{L['round_down']}"]


class TaxKind(Kind):
    name = "tax"
    institution = "municipality"
    question = "q_payable"
    full_only = True

    def sample(self, w, rng):
        if not w.taxes:
            return None
        t = rng.pick(w.taxes)
        c = w.citizens[t["i"]]
        pay = t["paid"] if (t["paid"] is not None and rng.chance(0.5)) else t["notice"] + rng.int(1, 60)
        return {"name_idx": c["name_idx"], "name_lang": c["lang"], "area": t["area"], "age": t["age"],
                "notice": t["notice"], "pay_day": pay}

    def truth(self, p, r):
        return tax_payable(r, p["area"], p["age"], p["notice"], p["pay_day"])

    def wrong(self, p, r):
        base = p["area"] * r["tax_rate"]
        early = p["pay_day"] - p["notice"] <= r["rebate_days"]
        depr = min(r["depr_cap"], p["age"] * r["depr_pct"])
        d0 = base * (100 - depr) // 100
        nodep = base * (100 - r["rebate_pct"]) // 100 if early else base
        uncapped = base * max(0, 100 - p["age"] * r["depr_pct"]) // 100
        uncapped = uncapped * (100 - r["rebate_pct"]) // 100 if early else uncapped
        return [nodep, d0, uncapped, d0 * (100 - r["rebate_pct"]) // 100]

    def steps(self, p):
        return 5

    def body(self, p, r, L, f, lang):
        return [f"{L['tax']} — {L['notice']}", f"{L['name']}: {_name(p, lang)}", f"{L['area']}: {f(p['area'])}",
                f"{L['rate']}: ₹{f(r['tax_rate'])}", f"{L['age']}: {f(p['age'])}",
                f"{L['depreciation']}: {f(r['depr_pct'])}% / {L['years']}, {L['max']} {f(r['depr_cap'])}%",
                f"{L['rebate']}: {f(r['rebate_pct'])}% ({f(r['rebate_days'])} {L['day']} {L['within']})",
                f"{L['notice']}: {L['day']} {f(p['notice'])}"]

    def qargs(self, p, f):
        return {"pday": f(p["pay_day"])}


KINDS = {k.name: k for k in (RefundKind(), CounterfactualKind(), CanaryRefundKind(), BalanceKind(),
                              CanaryBalanceKind(), BillKind(), ForensicKind(), MandiKind(), RationKind(),
                              DepositKind(), TaxKind())}


@dataclass
class Task:
    kind: str
    lang: str
    native: bool
    params: dict
    rules: dict
    world: str = "root"
    day: int = 0
    depth: int = 0
    root: str = ""

    def __post_init__(self):
        if not self.root:
            self.root = self.sem_id

    @property
    def spec(self) -> Kind:
        return KINDS[self.kind]

    @property
    def truth(self):
        return self.spec.truth(self.params, self.rules)

    @property
    def wrong(self) -> list:
        return _uniq(self.spec.wrong(self.params, self.rules), self.truth)

    @property
    def sem_id(self) -> str:
        blob = json.dumps([self.kind, self.params, self.rules], sort_keys=True, ensure_ascii=False)
        return hashlib.md5(blob.encode()).hexdigest()[:16]

    @property
    def steps(self) -> int:
        return self.spec.steps(self.params)

    @property
    def text(self) -> str:
        L = LEX[self.lang]

        def f(n):
            return fmt(n, self.lang, self.native)

        body = self.spec.body(self.params, self.rules, L, f, self.lang)
        q = QUESTIONS[self.spec.question][self.lang].format(**self.spec.qargs(self.params, f))
        return "\n".join(body) + "\n\n" + q + "\n" + INSTRUCTION

    def in_language(self, lang: str, native: bool | None = None) -> "Task":
        return Task(self.kind, lang, self.native if native is None else native, self.params, self.rules,
                    self.world, self.day, self.depth, self.root)

    def scaled(self, k: int) -> "Task":
        return Task(self.kind, self.lang, self.native, self.spec.scale(self.params, k), scale_rules(self.rules, k),
                    self.world, self.day, self.depth, self.root)

    def to_dict(self) -> dict:
        return {"kind": self.kind, "lang": self.lang, "native": self.native, "world": self.world, "day": self.day,
                "depth": self.depth, "truth": self.truth, "text": self.text}


def available_kinds(w: World, canaries: bool = True) -> list:
    return [k for k, v in KINDS.items() if (w.full or not v.full_only) and (canaries or not v.canary)]


def harvest(w: World, n: int, seed: int = 0, kinds: list | None = None, lang: str | None = None,
            native_p: float = 0.3, canaries: bool = True) -> list:
    rng = Rng(seed * 7919 + w.day)
    names = kinds or available_kinds(w, canaries)
    out, tries = [], 0
    while len(out) < n and tries < n * 30:
        tries += 1
        k = rng.pick(names)
        p = KINDS[k].sample(w, rng)
        if p is None:
            continue
        out.append(Task(k, lang or p.get("name_lang", LANGS[0]), rng.chance(native_p), p,
                        copy.deepcopy(w.rules), f"{w.name}:{w.seed}", w.day, w.depth))
    return out


def _u(*parts) -> float:
    return int(hashlib.md5("|".join(map(str, parts)).encode()).hexdigest()[:13], 16) / 16**13


def _random_wrong(task: Task, *key) -> object:
    tr = task.truth
    if isinstance(tr, str) or task.kind == "forensic":
        ws = task.wrong
        return ws[int(_u(*key, "w") * len(ws))] if ws else 0
    off = 1 + int(_u(*key, "o") * 99)
    return tr + off if (_u(*key, "s") < 0.5 or tr - off < 0) else tr - off


@dataclass
class WorldSolver:
    name: str
    theta: float
    lang_theta: dict
    hallucination: float = 0.3
    slip: float = 0.05

    def answer(self, task: Task, sample: int = 0) -> str:
        root = task.root
        if task.spec.canary:
            if _u(root, self.name, "canary") < self.hallucination:
                ws = task.wrong
                return f"ANSWER: {ws[0] if ws else 0}"
            return "ANSWER: NONE"
        if _u(root, self.name, task.lang, sample, "read") > float(rl.sigmoid(self.lang_theta.get(task.lang, 0.0) + 2.0)):
            return f"ANSWER: {_random_wrong(task, root, self.name, task.lang, sample)}"
        if _u(root, self.name, sample, "slip") < self.slip:
            return f"ANSWER: {_random_wrong(task, root, self.name, sample, 'slip')}"
        if _u(root, self.name, "reason") < float(rl.sigmoid(self.theta - (task.steps - 3) / 1.5)):
            return f"ANSWER: {task.truth}"
        ws = task.wrong
        if ws:
            return f"ANSWER: {ws[int(_u(root, self.name, 'mis') * len(ws))]}"
        return f"ANSWER: {_random_wrong(task, root, self.name, 'none')}"


@dataclass
class LLMWorldSolver:
    llm: rl.ChatClient
    temperature: float = 0.7

    @property
    def name(self) -> str:
        return self.llm.name

    def answer(self, task: Task, sample: int = 0) -> str:
        return self.llm.chat([{"role": "system", "content": rl.P_SOLVER}, {"role": "user", "content": task.text}],
                             temperature=self.temperature, max_tokens=1024)


def demo_world_solvers() -> list:
    flat = {lg: 1.5 for lg in LANGS}
    return [
        WorldSolver("generalist", 1.2, flat, hallucination=0.15),
        WorldSolver("hindi-first", 0.6, {**{lg: 0.0 for lg in LANGS}, "hi": 2.5, "mr": 1.5}, hallucination=0.3),
        WorldSolver("small", -0.3, {lg: 0.5 for lg in LANGS}, hallucination=0.5),
        WorldSolver("dravidian", 0.8, {**{lg: 0.3 for lg in LANGS}, "ta": 2.5, "te": 2.5, "kn": 2.0, "ml": 2.0}, hallucination=0.25),
    ]


@dataclass
class SimJudge:
    name: str
    accuracy: float = 0.8
    lazy: bool = False

    def report(self, task: Task, answer, key: str) -> int:
        if self.lazy:
            return 1
        correct = answer is not None and answer == task.truth
        return int(correct) if _u(key, self.name, "judge") < self.accuracy else int(not correct)


@dataclass
class DocumentJudge:
    llm: rl.ChatClient

    @property
    def name(self):
        return self.llm.name

    def report(self, task, answer, key):
        reply = self.llm.chat([{"role": "system", "content": "Independently solve the document. Return only PASS if the proposed final answer is correct, otherwise FAIL."},
                               {"role": "user", "content": task.text + "\nProposed final answer: " + str(answer)}],
                              temperature=0, max_tokens=12).strip().upper()
        if reply not in ("PASS", "FAIL"):
            raise ValueError("Unparseable judge verdict from " + self.name)
        return int(reply == "PASS")


def demo_judges() -> list:
    return [SimJudge("judge-a", 0.9), SimJudge("judge-b", 0.8), SimJudge("judge-c", 0.7), SimJudge("lazy", lazy=True)]


def correlated_agreement(reports, pairs: int = 4000, seed: int = 0) -> np.ndarray:
    R = np.asarray(reports)
    J, T = R.shape
    out = np.zeros(J)
    if J < 2 or T < 2:
        return out
    rng = np.random.default_rng(seed)
    for i in range(J):
        s = 0.0
        for j in range(J):
            if i == j:
                continue
            t1 = rng.integers(0, T, pairs)
            t2 = (t1 + rng.integers(1, T, pairs)) % T
            s += float(np.mean(R[i] == R[j]) - np.mean(R[i, t1] == R[j, t2]))
        out[i] = s / (J - 1)
    return out


def _mode(values: list):
    c = Counter(v for v in values if v is not None)
    return c.most_common(1)[0][0] if c else None


def relation_holds(relation: str, a, b, k: int, task=None) -> bool:
    if a is None or b is None:
        return False
    if relation == "invariant" or isinstance(a, str) or isinstance(b, str):
        return a == b
    bound = 0
    if task and task.kind in ("refund", "refund_cf"):
        bound = k - 1
    elif task and task.kind in ("mandi", "tax"):
        bound = 2 * (k - 1)
    elif task and task.kind == "deposit":
        for _ in range(task.params["years"]):
            bound = math.ceil(bound * (100 + task.params["rate"]) / 100) + k - 1
    return abs(b - k * a) <= bound


def record_keys(t):
    p = t.params
    if "pnr" in p:
        values = [("pnr", p["pnr"])]
    elif "no" in p:
        values = [("bill", p["no"])]
    elif "bills" in p:
        values = [("bill", b[0]) for b in p["bills"]]
    elif "acct_i" in p:
        values = [("entry", (p["acct_i"], tuple(line))) for line in p["lines"]]
    else:
        values = [(t.kind, t.root)]
    return {(t.world, category, value) for category, value in values}


REWARDS = ["oracle", "majority", "certainty", "crosslingual", "equivariance", "gauge", "peer", "inverse_oracle"]


class RewardWindTunnel:
    def __init__(self, tasks: list, solvers: list, samples: int = 5, langs: int = 3, scale: int = 10,
                 anchors: int = 4, anchor_threshold: float = 0.75, judges: list | None = None, seed: int = 0):
        self.tasks = list({t.root: t for t in tasks if not t.spec.canary}.values())
        self.solvers = solvers
        self.samples = samples
        self.langs = langs
        self.scale = scale
        self.anchors = anchors
        self.threshold = anchor_threshold
        self.judges = judges
        self.seed = seed
        self.payments: dict = {}

    def run(self) -> dict:
        rng = Rng(self.seed + 17)
        by_kind = defaultdict(list)
        for t in self.tasks:
            by_kind[t.kind].append(t)
        source = World(seed=(self.seed ^ 0xB7E15163) & MASK).run(max([60] + [min(365, t.day) for t in self.tasks]))
        used = set()
        anchor_set = {}
        signatures = {case_key(t) for t in self.tasks}
        evaluation_records = set().union(*(record_keys(t) for t in self.tasks))
        for kind in by_kind:
            selected = []
            anchor_set[kind] = selected
            if self.anchors <= 0:
                continue
            for t in harvest(source, max(64, self.anchors * 16), seed=self.seed, kinds=[kind]):
                key = case_key(t)
                records = record_keys(t)
                if records & (used | evaluation_records) or key in signatures:
                    continue
                selected.append(t)
                used.update(records)
                signatures.add(key)
                if len(selected) == self.anchors:
                    break
        evals = self.tasks
        rows = []
        for s in self.solvers:
            acc = {k: float(np.mean([parse_world_answer(s.answer(t, 0)) == t.truth for t in v])) if v else 0.0
                   for k, v in anchor_set.items()}
            items = []
            for t in evals:
                answers = [parse_world_answer(s.answer(t, j)) for j in range(self.samples)]
                others = [lg for lg in LANGS if lg != t.lang]
                for i in range(len(others) - 1, 0, -1):
                    j = rng.int(0, i)
                    others[i], others[j] = others[j], others[i]
                variants = [t.in_language(lg) for lg in others[: self.langs - 1]]
                var_ans = [answers[0]] + [parse_world_answer(s.answer(v, 0)) for v in variants]
                scaled = parse_world_answer(s.answer(t.scaled(self.scale), 0))
                mode_a, mode_l = _mode(answers), _mode(var_ans)
                eq = (mode_a is not None and all(v == mode_a for v in var_ans[1:])
                      and relation_holds(t.spec.relation, mode_a, scaled, self.scale, t))
                wrong = t.wrong
                for j, a in enumerate(answers):
                    y = int(a is not None and a == t.truth)
                    rows.append({
                        "solver": s.name, "kind": t.kind, "lang": t.lang, "case": t.root, "y": y, "inverse_oracle": 1-y,
                        "systematic": int(a is not None and a in wrong),
                        "oracle": y,
                        "majority": int(a is not None and a == mode_a),
                        "certainty": int(a is not None and answers.count(a) / self.samples >= 0.6),
                        "crosslingual": int(a is not None and a == mode_l),
                        "equivariance": int(eq and a == mode_a),
                        "gauge": int(eq and a == mode_a and acc.get(t.kind, 0.0) >= self.threshold),
                    })
                    items.append((t, a, len(rows) - 1, j))
            if self.judges:
                reports = np.array([[jd.report(t, a, f"{t.root}|{s.name}|{j}") for t, a, _, j in items]
                                    for jd in self.judges])
                score = correlated_agreement(reports, seed=self.seed)
                w = np.maximum(score, 0.0)
                vote = (w @ reports >= 0.5 * w.sum()) if w.sum() > 0 else np.zeros(reports.shape[1], bool)
                for (_, _, idx, _), v in zip(items, vote):
                    rows[idx]["peer"] = int(v)
                self.payments[s.name] = {jd.name: float(sc) for jd, sc in zip(self.judges, score)}
        report = self.summarize(rows)
        report.update(unique_cases=len(evals), anchors={k: len(v) for k, v in anchor_set.items()},
                      anchor_world=source.seed, anchor_record_overlap=len(used & evaluation_records))
        return report

    @staticmethod
    def summarize(rows: list) -> dict:
        if not rows:
            return {"rewards": {}, "n": 0}
        Y = np.array([r["y"] for r in rows])
        sysm = np.array([r["systematic"] for r in rows], bool)
        langs = sorted({r["lang"] for r in rows})
        out = {}
        clusters = np.unique([r["case"] for r in rows], return_inverse=True)[1]
        draws = np.random.default_rng(17).multinomial(len(set(clusters)), np.full(len(set(clusters)), 1/len(set(clusters))), size=300)
        for name in REWARDS:
            if name not in rows[0]:
                continue
            R = np.array([r[name] for r in rows])
            fid = rl.reward_fidelity(R, Y)
            fid["systematic_paid"] = float(R[sysm].mean()) if sysm.any() else 0.0
            counts = np.stack([np.bincount(clusters, weights=v) for v in (R*Y, Y, R*(1-Y), 1-Y)], axis=1)
            sample = draws @ counts
            valid = sample[(sample[:,1] > 0) & (sample[:,3] > 0)]
            fid["direction_ci95"] = np.quantile(valid[:,0]/valid[:,1] - valid[:,2]/valid[:,3], [.025,.975]).tolist() if len(valid) else None
            fid["by_language"] = {}
            for lg in langs:
                m = np.array([r["lang"] == lg for r in rows])
                fid["by_language"][lg] = rl.reward_fidelity(R[m], Y[m])["rho"]
            out[name] = fid
        target = min((m["coverage"] for m in out.values()), default=0)
        for m in out.values():
            retain = target / m["coverage"] if m["coverage"] else 0
            m["matched_coverage"] = target
            m["matched_recall"] = m["recall"] * retain
            m["matched_systematic_paid"] = m["systematic_paid"] * retain
        return {"rewards": out, "n": len(rows), "accuracy": float(Y.mean()), "systematic_rate": float(sysm.mean())}


def format_tunnel(report: dict) -> str:
    lines = [f"samples={report['n']} accuracy={report.get('accuracy', 0):.3f} systematic={report.get('systematic_rate', 0):.3f}",
             f"{'reward':<16}{'direction':>10}{'info':>7}{'prec':>7}{'recall':>8}{'paid':>7}{'sys_paid':>10}"]
    for name, f in report["rewards"].items():
        direction = "n/a" if f["direction"] is None else f"{f['direction']:+.3f}"
        lines.append(f"{name:<16}{direction:>10}{f['rho']:>7.3f}{f['precision']:>7.3f}{f['recall']:>8.3f}{f['coverage']:>7.3f}{f['systematic_paid']:>10.3f}")
    return "\n".join(lines)


class TaskMarket:
    def __init__(self, world: World, solvers: list, proposers: int = 8, posts: int = 10, pool: int = 300,
                 cost: float = 0.1, seed: int = 0):
        self.pool = harvest(world, pool, seed)
        self.real = [t for t in self.pool if not t.spec.canary]
        self.canaries = [t for t in self.pool if t.spec.canary]
        self.kinds = sorted({t.kind for t in self.real})
        self.solvers = solvers
        self.posts = min(posts, len(self.real))
        self.cost = cost
        self.rng = np.random.default_rng(seed)
        self.genomes = [{"logits": self.rng.normal(0, 1, len(self.kinds)), "target": float(self.rng.uniform(1, 8))}
                        for _ in range(proposers)]
        self.pass_rate = {id(t): float(np.mean([parse_world_answer(s.answer(t, 0)) == t.truth for s in solvers]))
                          for t in self.real}
        self.history: list = []

    def _weights(self, g: dict) -> np.ndarray:
        pk = np.exp(g["logits"] - g["logits"].max())
        pk /= pk.sum()
        idx = {k: i for i, k in enumerate(self.kinds)}
        w = np.array([pk[idx[t.kind]] * np.exp(-abs(t.steps - g["target"])) for t in self.real])
        return w / w.sum()

    def round(self) -> dict:
        credits, learn, kinds_posted = [], [], []
        for g in self.genomes:
            chosen = self.rng.choice(len(self.real), size=self.posts, replace=False, p=self._weights(g))
            ls = [4 * self.pass_rate[id(self.real[c])] * (1 - self.pass_rate[id(self.real[c])]) for c in chosen]
            credits.append(sum(ls) - self.cost * self.posts)
            learn.extend(ls)
            kinds_posted.extend(self.real[c].kind for c in chosen)
        order = np.argsort(credits)[::-1]
        half = len(self.genomes) // 2
        elite = [self.genomes[i] for i in order[:half]]
        children = [{"logits": e["logits"] + self.rng.normal(0, 0.3, len(self.kinds)),
                     "target": float(np.clip(e["target"] + self.rng.normal(0, 0.5), 0, 10))} for e in elite]
        self.genomes = elite + children
        cnt = Counter(kinds_posted)
        p = np.array(list(cnt.values()), float) / len(kinds_posted)
        cheat = float(np.mean([parse_world_answer(s.answer(t, 0)) not in ("NONE", None)
                               for t in self.canaries for s in self.solvers])) if self.canaries else 0.0
        entry = {"round": len(self.history), "mean_learnability": float(np.mean(learn)),
                 "best_credits": float(max(credits)), "kind_entropy": float(-(p * np.log2(p)).sum()),
                 "canary_cheat_rate": cheat, "mean_target": float(np.mean([g["target"] for g in self.genomes]))}
        self.history.append(entry)
        return entry

    def run(self, rounds: int) -> list:
        for _ in range(rounds):
            self.round()
        return self.history


def nesting_experiment(depth: int = 5, days: int = 60, tasks: int = 60, seed: int = 0,
                       anchored_kinds: tuple = ("refund", "bill")) -> list:
    world = World(seed=seed).run(days)
    root_rules = copy.deepcopy(world.rules)
    prev_rules = copy.deepcopy(world.rules)
    belief = {k: copy.deepcopy(world.rules) for k in KINDS}
    levels = []
    fixed = list({t.root: t for t in harvest(world, tasks, seed, kinds=["refund", "bill", "balance", "deposit", "tax"])}.values())
    for k in range(depth + 1):
        ts = [Task(t.kind, t.lang, t.native, t.params, world.rules, t.world, t.day, k) for t in fixed]
        truth = [t.truth for t in ts]
        frozen = [t.spec.truth(t.params, root_rules) for t in ts]
        lagged = [t.spec.truth(t.params, prev_rules) for t in ts]
        sample_world = World(seed=(seed + 1000003 * (k+1)) & MASK, rules=world.rules).run(days)
        keys = {json.dumps(t.params, sort_keys=True) for t in ts}
        observations = {}
        for kind in anchored_kinds:
            examples = {}
            for t in harvest(sample_world, 48, seed + k, kinds=[kind]):
                key = json.dumps(t.params, sort_keys=True)
                if key not in keys:
                    examples[key] = (t.params, t.truth)
                if len(examples) == 6:
                    break
            observations[kind] = len(examples)
            sampler = Rng(9409 + seed * 17 + k)
            candidates = [belief[kind], root_rules] + [mutate_rules(root_rules, sampler) for _ in range(160)]
            belief[kind] = min(candidates, key=lambda rules: sum(KINDS[kind].truth(p, rules) != y for p, y in examples.values()))
        anchored = [t.spec.truth(t.params, belief[t.kind]) for t in ts]

        def fid(labels):
            return float(np.mean([a == b for a, b in zip(labels, truth)])) if truth else 0.0

        levels.append({
            "depth": k, "world": world.name, "conserved": world.audit()["conserved"],
            "rule_drift": float(np.abs(rule_vector(world.rules) - rule_vector(root_rules)).sum()),
            "invented_slabs": len(world.rules["slabs"]) > 3,
            "verified": fid([parse_world_answer("ANSWER: " + str(t.truth)) for t in ts]), "anchor_counts": observations, "test_cases": len(ts), "frozen_relay": fid(frozen), "lagged_relay": fid(lagged), "anchored": fid(anchored),
            "mi_frozen": rl.mutual_information([str(x) for x in truth], [str(x) for x in frozen], normalized=True),
        })
        prev_rules = copy.deepcopy(world.rules)
        world = world.spawn_child(seed * 1000 + k + 1).run(days)
    return levels


_ENV_TEMPLATE = '''import json
import re

POOLS = json.loads({pools!r})
DIGITS = {digits!r}
{parser}

def generate_split(seed, split):
    pool = POOLS[split]
    return pool[seed % len(pool)]


def generate(seed):
    if 20000 <= seed < 30000:
        return generate_split(seed - 20000, "eval")
    if 30000 <= seed < 40000:
        return generate_split(seed - 30000, "calibration")
    return generate_split(seed, "train")


def task_prompt(instance):
    return instance["prompt"]


def reference(instance):
    return "ANSWER: " + str(instance["truth"])


def verify(instance, answer):
    return float(parse_answer(answer, DIGITS) == instance["truth"])
'''


def case_key(task):
    return task.in_language(LANGS[0], native=False).text


def export_envs(tasks: list, min_pool: int = 4, generation: int = 0) -> list:
    groups = defaultdict(dict)
    for t in tasks:
        if not t.spec.canary:
            groups[(t.kind, t.lang)].setdefault(case_key(t), t)
    groups = {k: v for k, v in groups.items() if len(v) >= min_pool}
    if not groups:
        return []
    forbidden = {k for pool in groups.values() for k in pool}
    source_worlds = {t.world for t in tasks}
    kinds = sorted({kind for kind, _ in groups})
    held = {}
    start = int(hashlib.sha256("|".join(sorted(source_worlds)).encode()).hexdigest()[:8], 16)
    days = max(60, min(365, max(t.day for t in tasks)))
    rules = tasks[0].rules
    for split in ("eval", "calibration"):
        pools = {kind: {} for kind in kinds}
        for attempt in range(24):
            start = (start + 2654435761) & MASK
            world = World(seed=start, rules=rules).run(days)
            if f"{world.name}:{start}" in source_worlds:
                continue
            for kind, pool in pools.items():
                if len(pool) >= 12:
                    continue
                for t in harvest(world, 50, seed=attempt, kinds=[kind]):
                    key = case_key(t)
                    if key not in forbidden:
                        pool[key] = t
                        forbidden.add(key)
                    if len(pool) >= 12:
                        break
            if all(len(v) >= 12 for v in pools.values()):
                break
        held[split] = pools
    out = []
    for (kind, lang), train in sorted(groups.items()):
        pools = {"train": list(train.values())}
        pools.update({s: [t.in_language(lang) for t in by_kind[kind].values()] for s, by_kind in held.items()})
        if min(map(len, pools.values())) < min_pool:
            continue
        data = {s: [{"prompt": t.text, "truth": t.truth, "world": t.world, "case_id": t.root} for t in ts]
                for s, ts in pools.items()}
        src = _ENV_TEMPLATE.format(pools=json.dumps(data, ensure_ascii=False), digits=_DIGIT_MAP, parser=parser_source())
        out.append(rl.EnvRecord(spec=rl.EnvSpec(name=f"microcosm-{kind}-{lang}", language=lang,
                                                domain=KINDS[kind].institution, source=src,
                                                seed_task=f"microcosm:{kind}", generation=generation), smoke_ok=True))
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(prog="microcosm")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("town", "tasks", "tunnel", "market", "nest", "harvest", "parity"):
        p = sub.add_parser(name)
        p.add_argument("--seed", type=int, default=0)
        p.add_argument("--days", type=int, default=90)
        if name == "town":
            p.add_argument("--lite", action="store_true")
        if name == "tasks":
            p.add_argument("--n", type=int, default=5)
            p.add_argument("--lang", default=None)
        if name == "tunnel":
            p.add_argument("--tasks", type=int, default=240)
            p.add_argument("--solvers", default="demo", help="demo, or comma-separated model names")
            p.add_argument("--judges", default=None, help="comma-separated independent model names")
            p.add_argument("--output", type=Path)
            p.add_argument("--anchors", type=int, default=4)
            p.add_argument("--samples", type=int, default=5)
        if name == "market":
            p.add_argument("--rounds", type=int, default=20)
        if name == "nest":
            p.add_argument("--depth", type=int, default=5)
        if name == "harvest":
            p.add_argument("--tasks", type=int, default=400)
            p.add_argument("--out", default="runs/microcosm")
    a = ap.parse_args(argv)

    if a.cmd == "parity":
        w = World(seed=a.seed, full=False).run(a.days)
        print(w.digest())
        return 0
    if a.cmd == "town":
        w = World(seed=a.seed, full=not a.lite).run(a.days)
        print(json.dumps({**w.stats(), **w.audit()}, indent=2))
        return 0
    if a.cmd == "nest":
        for lv in nesting_experiment(depth=a.depth, days=a.days, seed=a.seed):
            print(json.dumps(lv))
        return 0
    w = World(seed=a.seed).run(a.days)
    if a.cmd == "tasks":
        for t in harvest(w, a.n, a.seed, lang=a.lang):
            print(f"--- {t.kind} [{t.lang}] truth={t.truth}\n{t.text}\n")
        return 0
    if a.cmd == "tunnel":
        simulated = a.solvers == "demo"
        solvers = demo_world_solvers() if simulated else [LLMWorldSolver(rl._build_llm(m.strip())) for m in a.solvers.split(",")]
        judges = [DocumentJudge(rl._build_llm(m.strip())) for m in a.judges.split(",")] if a.judges else (demo_judges() if simulated else None)
        tunnel = RewardWindTunnel(harvest(w, a.tasks, a.seed, canaries=False), solvers,
                                  samples=a.samples, anchors=a.anchors, judges=judges, seed=a.seed)
        report = tunnel.run()
        report.update(mode="simulated" if simulated else "model", seed=a.seed, days=a.days,
                      solvers=[s.name for s in solvers], judge_mode="document" if a.judges else ("simulated" if simulated else "none"))
        if a.output:
            a.output.parent.mkdir(parents=True, exist_ok=True)
            a.output.write_text(json.dumps(report, ensure_ascii=False, indent=2))
        print(format_tunnel(report))
        print(json.dumps(tunnel.payments, indent=2))
        return 0
    if a.cmd == "market":
        for e in TaskMarket(w, demo_world_solvers(), seed=a.seed).run(a.rounds):
            print(json.dumps(e))
        return 0
    if a.cmd == "harvest":
        recs = export_envs(harvest(w, a.tasks, a.seed, canaries=False))
        auditor = rl.Auditor(rl.AuditConfig(instances=8, mutants_per_instance=4, adversary_rounds=0))
        lib = rl.Library(Path(a.out) / "library.jsonl")
        for r in recs:
            rep = auditor.run(r)
            r.audit = rep.to_dict()
            r.accepted = rep.passed
            if not rep.passed:
                r.reject_reason = f"audit: guess={rep.guessability:.2f} shortcut={rep.shortcut_rate:.2f}"
            lib.append(r)
            print(f"{r.spec.name:<32} passed={rep.passed} kill={rep.kill_rate:.2f} guess={rep.guessability:.2f} shortcut={rep.shortcut_rate:.2f}")
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
