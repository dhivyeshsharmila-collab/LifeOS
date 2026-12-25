import { useStore } from './store';

// Keyed by the English text, so anything not listed here simply stays in English.
const ta: Record<string, string> = {
  'Command Center': 'கட்டளை மையம்', Home: 'முகப்பு', Assistant: 'உதவி', 'Day Architect': 'நாள் திட்டமிடுபவர்', 'Life Inbox': 'வாழ்க்கை உள்பெட்டி',
  Tasks: 'பணிகள்', Calendar: 'நாட்காட்டி', Goals: 'இலக்குகள்', 'Focus Room': 'கவன அறை', Expenses: 'செலவுகள்', Budgets: 'வரவுசெலவுத் திட்டம்',
  Savings: 'சேமிப்பு', Subscriptions: 'சந்தாக்கள்', 'Financial Twin': 'நிதி மாதிரி', Shopping: 'கொள்முதல்', 'Shared Expenses': 'பகிர்ந்த செலவுகள்',
  Habits: 'பழக்கங்கள்', Wellness: 'நலம்', Notes: 'குறிப்புகள்', Documents: 'ஆவணங்கள்', Reports: 'அறிக்கைகள்', Settings: 'அமைப்புகள்',
  Automations: 'தானியக்கம்', Integrations: 'இணைப்புகள்', Insights: 'நுண்ணறிவு', Timeline: 'காலவரிசை', 'Life Graph': 'வாழ்க்கை வரைபடம்',
  Decisions: 'முடிவுகள்', 'Time Budget': 'நேரத் திட்டம்', Contacts: 'தொடர்புகள்', Travel: 'பயணம்', Learning: 'கற்றல்', Career: 'தொழில்', Admin: 'நிர்வாகம்',
  Today: 'இன்று', Plan: 'திட்டம்', Money: 'பணம்', Life: 'வாழ்க்கை', More: 'மேலும்', Search: 'தேடு',
  'Good morning': 'காலை வணக்கம்', 'Good afternoon': 'மதிய வணக்கம்', 'Good evening': 'மாலை வணக்கம்',
  'New task': 'புதிய பணி', 'Add expense': 'செலவு சேர்', Add: 'சேர்', Save: 'சேமி', Cancel: 'ரத்து', 'Add new': 'புதியது சேர்', Items: 'பட்டியல்', Open: 'திற',
  'Spent this month': 'இம்மாத செலவு', 'Budget left': 'மீதமுள்ள தொகை', 'Habits today': 'இன்றைய பழக்கங்கள்', 'Focus today': 'இன்றைய கவன நேரம்',
  "Today's schedule": 'இன்றைய அட்டவணை', 'Priority tasks': 'முக்கிய பணிகள்', 'Goal progress': 'இலக்கு முன்னேற்றம்', 'Renewals in 30 days': '30 நாட்களில் புதுப்பிப்புகள்', 'Quick notes': 'விரைவுக் குறிப்புகள்',
  Income: 'வருமானம்', Expense: 'செலவு', Balance: 'இருப்பு', Amount: 'தொகை', Category: 'வகை', Date: 'தேதி', Type: 'இனம்', Note: 'குறிப்பு', Title: 'தலைப்பு', Name: 'பெயர்', Task: 'பணி', Priority: 'முன்னுரிமை',
  'No events today.': 'இன்று நிகழ்வுகள் இல்லை.', 'No goals yet.': 'இன்னும் இலக்குகள் இல்லை.', 'No notes yet.': 'இன்னும் குறிப்புகள் இல்லை.', 'Nothing due.': 'நிலுவை எதுவும் இல்லை.',
  'Welcome to LifeOS': 'LifeOS-க்கு வரவேற்கிறோம்', Language: 'மொழி', 'Your name': 'உங்கள் பெயர்', Occupation: 'தொழில் வகை', Currency: 'நாணயம்',
  'Working day starts': 'வேலை நாள் தொடக்கம்', 'Working day ends': 'வேலை நாள் முடிவு', 'Monthly budget (optional)': 'மாத வரவுசெலவு (விருப்பம்)', 'A personal goal (optional)': 'ஒரு தனிப்பட்ட இலக்கு (விருப்பம்)',
  Continue: 'தொடரவும்', Back: 'பின்செல்', Skip: 'தவிர்', Finish: 'முடி',
  'One Life. One System. Infinite Possibilities.': 'ஒரு வாழ்க்கை. ஒரு அமைப்பு. எல்லையற்ற வாய்ப்புகள்.',
  'Tasks, money, habits and goals in one calm, private place.': 'பணிகள், பணம், பழக்கங்கள், இலக்குகள் அனைத்தும் ஒரே அமைதியான இடத்தில்.',
  'Plans around your meetings': 'உங்கள் சந்திப்புகளைச் சுற்றி திட்டமிடும்', 'Budgets to the last paisa': 'கடைசி பைசா வரை கணக்கு', 'Streaks that keep you going': 'தொடர்ச்சி உங்களை ஊக்குவிக்கும்', 'See progress and conflicts': 'முன்னேற்றத்தையும் முரண்பாடுகளையும் காண்க',
  'Tell us about you': 'உங்களைப் பற்றி சொல்லுங்கள்', 'Shape your day': 'உங்கள் நாளை அமையுங்கள்', 'What matters to you?': 'உங்களுக்கு எது முக்கியம்?',
  'Email (optional)': 'மின்னஞ்சல் (விருப்பம்)', 'Choose an avatar colour': 'அவதார நிறத்தைத் தேர்ந்தெடுங்கள்', 'Avatar colour': 'அவதார நிறம்',
  'Save money': 'பணம் சேமிக்க', 'Get fitter': 'உடல்நலம் மேம்பட', 'Grow my career': 'தொழிலில் வளர', 'Learn a new skill': 'புதிய திறன் கற்க', 'Family time': 'குடும்ப நேரம்',
  'Welcome back': 'மீண்டும் வரவேற்கிறோம்', 'This profile is stored on this device and has no password.': 'இந்த சுயவிவரம் இந்தச் சாதனத்தில் மட்டுமே உள்ளது; கடவுச்சொல் இல்லை.',
  'Enter LifeOS': 'LifeOS-க்குள் செல்', 'Edit my details': 'என் விவரங்களைத் திருத்து', Lock: 'பூட்டு',
  'Please enter your name.': 'உங்கள் பெயரை உள்ளிடுங்கள்.', 'Check the email address.': 'மின்னஞ்சல் முகவரியைச் சரிபார்க்கவும்.', 'Enter a valid amount or leave it empty.': 'சரியான தொகையை உள்ளிடுங்கள் அல்லது காலியாக விடுங்கள்.',
  'Work day': 'வேலை நாள்', 'No budget set': 'வரவுசெலவு அமைக்கவில்லை', 'Keep the streak': 'தொடர்ச்சியைத் தொடருங்கள்', 'Deep work': 'ஆழ்ந்த வேலை', 'All clear. Add a task to get started.': 'எல்லாம் முடிந்தது. புதிய பணியைச் சேருங்கள்.',
  'Plan it, then tick it off': 'திட்டமிடு, முடித்துக் குறி', 'Watch your targets grow': 'உங்கள் சேமிப்பு இலக்கு வளரட்டும்', 'Energy, sleep and mood': 'ஆற்றல், தூக்கம், மனநிலை', 'Receipts read for you': 'ரசீதுகளைப் படித்துத் தரும்',
  Student: 'மாணவர்', Professional: 'பணியாளர்', Freelancer: 'சுயதொழில்', Entrepreneur: 'தொழில்முனைவோர்', Other: 'மற்றவை',
};

export const translate = (text: string, language: string) => (language === 'ta' ? (ta[text] ?? text) : text);

export function useT() {
  const language = useStore((s) => s.settings.language);
  return (text: string) => translate(text, language);
}
