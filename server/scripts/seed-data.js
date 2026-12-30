// Sample data for a new database. Operators and members are invented.

// name, state, latitude, longitude, boarding points
const cities = [
  ['Bengaluru', 'Karnataka', 12.9716, 77.5946, ['Majestic', 'Shanti Nagar', 'Silk Board', 'Electronic City']],
  ['Chennai', 'Tamil Nadu', 13.0827, 80.2707, ['Koyambedu', 'Guindy', 'Tambaram', 'Perungalathur']],
  ['Hyderabad', 'Telangana', 17.385, 78.4867, ['Ameerpet', 'Lakdikapul', 'Dilsukhnagar', 'LB Nagar']],
  ['Mumbai', 'Maharashtra', 19.076, 72.8777, ['Borivali', 'Dadar', 'Sion', 'Vashi']],
  ['Pune', 'Maharashtra', 18.5204, 73.8567, ['Shivajinagar', 'Swargate', 'Hadapsar', 'Wakad']],
  ['Goa', 'Goa', 15.4909, 73.8278, ['Mapusa', 'Panaji', 'Margao']],
  ['Kochi', 'Kerala', 9.9312, 76.2673, ['Vyttila Hub', 'Kaloor', 'Edappally', 'Aluva']],
  ['Thiruvananthapuram', 'Kerala', 8.5241, 76.9366, ['Thampanoor', 'Kazhakkoottam', 'Technopark']],
  ['Coimbatore', 'Tamil Nadu', 11.0168, 76.9558, ['Gandhipuram', 'Ukkadam', 'Hope College']],
  ['Madurai', 'Tamil Nadu', 9.9252, 78.1198, ['Mattuthavani', 'Arappalayam', 'Kalavasal']],
  ['Ooty', 'Tamil Nadu', 11.4102, 76.695, ['Ooty Bus Stand', 'Charing Cross']],
  ['Munnar', 'Kerala', 10.0889, 77.0595, ['Munnar Town', 'Old Munnar']],
  ['Mysuru', 'Karnataka', 12.2958, 76.6394, ['Suburban Bus Stand', 'Columbia Asia Junction']],
  ['Mangaluru', 'Karnataka', 12.9141, 74.856, ['KSRTC Bus Stand', 'Pumpwell', 'Surathkal']],
  ['Vijayawada', 'Andhra Pradesh', 16.5062, 80.648, ['Pandit Nehru Bus Station', 'Benz Circle']],
  ['Visakhapatnam', 'Andhra Pradesh', 17.6868, 83.2185, ['Dwaraka Bus Station', 'Gajuwaka', 'Maddilapalem']],
  ['Tirupati', 'Andhra Pradesh', 13.6288, 79.4192, ['Central Bus Station', 'Alipiri']],
  ['Delhi', 'Delhi', 28.6139, 77.209, ['Kashmere Gate', 'Majnu Ka Tilla', 'Anand Vihar']],
  ['Jaipur', 'Rajasthan', 26.9124, 75.7873, ['Sindhi Camp', 'Narayan Singh Circle', 'Transport Nagar']],
  ['Agra', 'Uttar Pradesh', 27.1767, 78.0081, ['ISBT Agra', 'Idgah Bus Stand']],
  ['Manali', 'Himachal Pradesh', 32.2432, 77.1892, ['Volvo Bus Stand', 'Private Bus Stand']],
  ['Ahmedabad', 'Gujarat', 23.0225, 72.5714, ['Paldi', 'Geeta Mandir', 'CTM Cross Road']],
  ['Indore', 'Madhya Pradesh', 22.7196, 75.8577, ['Vijay Nagar', 'Teen Imli']],
  ['Kolkata', 'West Bengal', 22.5726, 88.3639, ['Esplanade', 'Ultadanga', 'Karunamoyee']],
  ['Siliguri', 'West Bengal', 26.7271, 88.3953, ['Tenzing Norgay Bus Terminus', 'Sevoke Road']],
];

// from, to, distance in km, minutes, base fare for an AC seater
const routes = [
  ['Bengaluru', 'Chennai', 346, 390, 650],
  ['Bengaluru', 'Hyderabad', 570, 540, 950],
  ['Bengaluru', 'Kochi', 550, 630, 1050],
  ['Bengaluru', 'Goa', 560, 660, 1100],
  ['Bengaluru', 'Mysuru', 145, 195, 320],
  ['Bengaluru', 'Ooty', 270, 420, 700],
  ['Bengaluru', 'Mangaluru', 352, 450, 750],
  ['Bengaluru', 'Tirupati', 250, 330, 520],
  ['Bengaluru', 'Coimbatore', 363, 420, 700],
  ['Chennai', 'Madurai', 462, 480, 750],
  ['Chennai', 'Coimbatore', 505, 510, 800],
  ['Chennai', 'Hyderabad', 627, 690, 1100],
  ['Chennai', 'Kochi', 690, 750, 1150],
  ['Kochi', 'Munnar', 126, 240, 400],
  ['Kochi', 'Thiruvananthapuram', 205, 330, 450],
  ['Hyderabad', 'Vijayawada', 275, 315, 500],
  ['Hyderabad', 'Visakhapatnam', 620, 690, 1100],
  ['Mumbai', 'Pune', 150, 210, 400],
  ['Mumbai', 'Goa', 590, 720, 1200],
  ['Pune', 'Goa', 445, 600, 950],
  ['Mumbai', 'Ahmedabad', 525, 540, 900],
  ['Ahmedabad', 'Indore', 390, 480, 700],
  ['Delhi', 'Jaipur', 280, 330, 550],
  ['Delhi', 'Agra', 230, 240, 450],
  ['Delhi', 'Manali', 535, 780, 1300],
  ['Kolkata', 'Siliguri', 580, 720, 1100],
];

const operators = ['Kaveri Lines', 'Neela Travels', 'Sahyadri Express', 'Orbit Coaches', 'Malabar Rider', 'Deccan Star'];

// departure time, seat type, AC, fare compared with the base, amenities
const services = [
  ['06:30', 'seater', true, 1, ['charging', 'water', 'tracking']],
  ['13:15', 'semi', false, 0.75, ['charging', 'water']],
  ['20:45', 'sleeper', true, 1.45, ['wifi', 'charging', 'blanket', 'water', 'reading-light', 'tracking']],
  ['22:30', 'sleeper', false, 1.1, ['charging', 'reading-light', 'tracking']],
  ['23:15', 'semi', true, 1.15, ['wifi', 'charging', 'blanket', 'water']],
];

const plates = {
  Bengaluru: 'KA01', Chennai: 'TN09', Kochi: 'KL07', Hyderabad: 'TS09', Mumbai: 'MH01',
  Pune: 'MH12', Ahmedabad: 'GJ01', Delhi: 'DL01', Kolkata: 'WB02',
};

// slug, name, topic, description
const boards = [
  ['south-routes', 'South India routes', 'routes', 'Buses across Karnataka, Tamil Nadu, Kerala, Andhra and Telangana'],
  ['west-routes', 'West coast and Konkan routes', 'routes', 'Mumbai, Pune, Goa, Gujarat and the ghats between them'],
  ['north-east-routes', 'North and East routes', 'routes', 'Delhi, the hills, Rajasthan, Bengal and beyond'],
  ['hill-stations', 'Hill stations', 'destinations', 'Ooty, Munnar, Manali, Siliguri and other cool places'],
  ['beaches', 'Beaches and coast', 'destinations', 'Goa, Kochi, Visakhapatnam and quiet shores'],
  ['temples-heritage', 'Temples and heritage', 'destinations', 'Madurai, Tirupati, Mysuru, Jaipur and Agra'],
  ['first-time', 'First bus journey', 'advice', 'Questions and answers for new travellers'],
  ['safety', 'Safety and solo travel', 'advice', 'Travelling alone, at night, or with children'],
  ['food-packing', 'Food stops and packing', 'advice', 'What to carry and where to eat on the way'],
];

const members = [
  ['demo', 'Meera Nair', true, 'Kochi', 'Weekend traveller. Window seat, always.'],
  ['arjun', 'Arjun Rao', true, 'Bengaluru', 'Night buses, filter coffee and long playlists.'],
  ['kavya', 'Kavya Raman', true, 'Chennai', 'I plan family trips and write down what worked.'],
  ['imran', 'Imran Sheikh', true, 'Pune', 'Taking photos from bus windows since 2014.'],
  ['newbie', 'Rohan Das', false, 'Kolkata', ''],
];

// author, board, kind, title, body, from, to, photo, days ago, people who like it
const posts = [
  ['imran', 'west-routes', 'photo', 'Sunrise from the Pune to Goa bus', 'The driver slowed down near Amboli and half the bus woke up for this view. Ask for a seat on the left side if you are going towards Goa.', 'Pune', 'Goa', 'ghats', 1, ['demo', 'arjun', 'kavya']],
  ['arjun', 'south-routes', 'story', 'My first night sleeper from Bengaluru to Chennai', 'I always took the train on this route, so I was not sure about a night bus.\n\nWe left Silk Board a little late, but the lower berth was clean and the blanket was actually warm. There was one tea stop near Vellore around 1 am. I woke up at Koyambedu and was at my cousin\'s house for breakfast.\n\nI would do it again, with ear plugs next time.', 'Bengaluru', 'Chennai', 'night', 2, ['demo', 'kavya', 'imran']],
  ['kavya', 'food-packing', 'tip', 'Six things I pack for every overnight bus', '1. A light shawl, even in summer, because the AC gets cold after midnight.\n2. A small lock and chain for the bag.\n3. Lemon or ginger sweets for the ghat roads.\n4. A power bank. Charging points do not always work.\n5. Wet wipes and a paper soap.\n6. A photo of your ticket saved offline.', '', '', null, 3, ['demo', 'arjun']],
  ['demo', 'hill-stations', 'story', 'Two slow days in Munnar without a car', 'We took the morning bus from Vyttila and sat on the right for the waterfalls after Neriamangalam.\n\nIn Munnar we walked to the tea museum, and used local buses for Mattupetty and Top Station. The last bus back from Top Station leaves in the afternoon, so check the time at the stand first.', 'Kochi', 'Munnar', 'tea', 4, ['arjun', 'imran', 'kavya']],
  ['kavya', 'safety', 'question', 'Which seat do you choose when you travel alone at night?', 'I am taking a night bus alone for the first time next month. Do you prefer a single berth near the front, or something closer to the middle? Anything else I should check before booking?', '', '', null, 5, ['demo']],
  ['imran', 'beaches', 'photo', 'Evening light at the end of the Goa route', 'Got down at Panaji at 5 pm, left the bag at the hostel and walked straight to Miramar. Worth all twelve hours from Mumbai.', 'Mumbai', 'Goa', 'beach', 8, ['demo', 'arjun']],
  ['arjun', 'temples-heritage', 'tip', 'Reaching Tirupati in time for an early darshan', 'Take a bus that reaches the Central Bus Station before 4 am. Buses up the hill start very early from the same stand, and there is a cloak room for large bags. Keep an ID card with you.', 'Bengaluru', 'Tirupati', null, 10, ['kavya']],
  ['demo', 'first-time', 'question', 'How early should I reach the boarding point?', 'My ticket says 8:45 pm at Silk Board. Is ten minutes enough, or do buses sometimes come before the time?', 'Bengaluru', 'Kochi', null, 12, []],
];

// post number, author, text, replies [author, text]
const comments = [
  [0, 'demo', 'Left side noted! Which month was this?', [['imran', 'Second week of December. Mornings were very clear.']]],
  [0, 'arjun', 'I have slept through this view at least five times.', []],
  [1, 'kavya', 'The tea stop near Vellore is my favourite part of this route.', [['arjun', 'Same here. The one with the yellow board, right?']]],
  [1, 'demo', 'Thank you, I was thinking about a lower berth for my parents on this one.', []],
  [1, 'imran', 'Koyambedu to the metro is a five minute walk, if anybody wonders.', []],
  [2, 'imran', 'Adding one more: a small torch, so you do not wake everybody up with your phone.', []],
  [3, 'imran', 'Top Station by local bus is such a good idea.', []],
  [4, 'demo', 'Single berth, lower deck, second or third from the front. I also share the live location with my sister.', [['kavya', 'Very helpful, thank you!']]],
  [7, 'arjun', 'Reach 20 minutes early. Silk Board traffic makes the timing go both ways.', []],
];

module.exports = { cities, routes, operators, services, plates, boards, members, posts, comments };
