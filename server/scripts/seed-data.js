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
  ['imran', 'west-routes', 'photo', 'Morning view from the Pune to Goa bus', 'The driver slowed down near Amboli and half the bus woke up for this view. Ask for a seat on the left side if you are going towards Goa.', 'Pune', 'Goa', 'ghats', 1, ['demo', 'arjun', 'kavya']],
  ['arjun', 'south-routes', 'story', 'My first night sleeper from Bengaluru to Chennai', 'I always took the train on this route, so I was not sure about a night bus.\n\nWe left Silk Board a little late, but the lower berth was clean and the blanket was actually warm. There was one tea stop near Vellore around 1 am. I woke up at Koyambedu and was at my cousin\'s house for breakfast.\n\nI would do it again, with ear plugs next time.', 'Bengaluru', 'Chennai', 'night', 2, ['demo', 'kavya', 'imran']],
  ['kavya', 'food-packing', 'tip', 'Six things I pack for every overnight bus', '1. A light shawl, even in summer, because the AC gets cold after midnight.\n2. A small lock and chain for the bag.\n3. Lemon or ginger sweets for the ghat roads.\n4. A power bank. Charging points do not always work.\n5. Wet wipes and a paper soap.\n6. A photo of your ticket saved offline.', '', '', null, 3, ['demo', 'arjun']],
  ['demo', 'hill-stations', 'story', 'Two slow days in Munnar without a car', 'We took the morning bus from Vyttila and sat on the right for the waterfalls after Neriamangalam.\n\nIn Munnar we walked to the tea museum, and used local buses for Mattupetty and Top Station. The last bus back from Top Station leaves in the afternoon, so check the time at the stand first.', 'Kochi', 'Munnar', 'tea', 4, ['arjun', 'imran', 'kavya']],
  ['kavya', 'safety', 'question', 'Which seat do you choose when you travel alone at night?', 'I am taking a night bus alone for the first time next month. Do you prefer a single berth near the front, or something closer to the middle? Anything else I should check before booking?', '', '', null, 5, ['demo']],
  ['imran', 'beaches', 'photo', 'Miramar beach at the end of the Goa route', 'Got down at Panaji at 5 pm, left the bag at the hostel and walked straight to Miramar. Worth all twelve hours from Mumbai.', 'Mumbai', 'Goa', 'beach', 8, ['demo', 'arjun']],
  ['arjun', 'temples-heritage', 'tip', 'Reaching Tirupati in time for an early darshan', 'Take a bus that reaches the Central Bus Station before 4 am. Buses up the hill start very early from the same stand, and there is a cloak room for large bags. Keep an ID card with you.', 'Bengaluru', 'Tirupati', null, 10, ['kavya']],
  ['demo', 'first-time', 'question', 'How early should I reach the boarding point?', 'My ticket says 8:45 pm at Silk Board. Is ten minutes enough, or do buses sometimes come before the time?', 'Bengaluru', 'Kochi', null, 12, []],
  ['kavya', 'south-routes', 'tip', 'Chennai to Madurai: day bus or night bus?', 'I have done both. The night bus saves a day, and you reach Mattuthavani early enough for a quiet walk around the temple streets.\n\nThe day bus is better with children, because the stops are longer and everybody can stretch.', 'Chennai', 'Madurai', null, 6, ['demo', 'arjun']],
  ['demo', 'south-routes', 'question', 'Is the Bengaluru to Kochi night bus comfortable for parents?', 'My parents are in their sixties and want to avoid the airport. Would you book two lower berths, or is a semi sleeper easier for getting up at stops?', 'Bengaluru', 'Kochi', null, 9, ['kavya']],
  ['arjun', 'south-routes', 'story', 'A rainy evening on the way to Mangaluru', 'It rained from Hassan onwards and the bus went slowly through the ghat. Nobody complained. Someone passed around banana chips, and the driver stopped a little longer for tea. We were late, but it was one of my nicest trips.', 'Bengaluru', 'Mangaluru', null, 14, ['imran']],
  ['imran', 'west-routes', 'tip', 'Mumbai to Pune on a Friday evening', 'Leave before 4 pm or after 9 pm if you can. If you must travel in between, board at Vashi instead of Dadar, so you skip part of the city traffic.', 'Mumbai', 'Pune', null, 7, ['demo', 'kavya']],
  ['kavya', 'west-routes', 'question', 'Any food stop you like between Ahmedabad and Mumbai?', 'We are taking the day bus with two hungry teenagers. Do buses usually stop for a full meal, or should I pack lunch?', 'Mumbai', 'Ahmedabad', null, 11, ['imran']],
  ['arjun', 'north-east-routes', 'story', 'Thirteen hours to Manali and I would go again', 'The first half is highway and sleep. Then you wake up with the river next to the road and forget how stiff your neck is.\n\nCarry something warm in your hand bag, not in the hold. It gets cold well before you arrive.', 'Delhi', 'Manali', 'manali', 3, ['demo', 'imran', 'kavya']],
  ['demo', 'north-east-routes', 'tip', 'Delhi to Agra for one day', 'Take the first morning bus and book the return for the evening before you leave. The Taj Mahal is closed on Fridays, so check the day of your trip first.', 'Delhi', 'Agra', 'agra', 8, ['kavya', 'arjun']],
  ['imran', 'north-east-routes', 'question', 'Kolkata to Siliguri by night: which side has less light?', 'I sleep badly when headlights shine in. Has anybody noticed which side of the bus is darker on this road?', 'Kolkata', 'Siliguri', null, 13, []],
  ['kavya', 'hill-stations', 'tip', 'Motion sickness on the road to Ooty', 'Sit near the front, look at the road and not at your phone, and eat something light before the climb starts. Asking for a window seat helps my daughter the most.', 'Bengaluru', 'Ooty', 'ooty', 5, ['demo', 'imran']],
  ['imran', 'hill-stations', 'question', 'How many days are enough for Manali without a car?', 'I have five days including both bus journeys. Is it better to stay in one place, or to try a day trip by local bus too?', 'Delhi', 'Manali', null, 15, ['arjun']],
  ['arjun', 'beaches', 'tip', 'Visakhapatnam beaches by city bus', 'You do not need a taxi for the coast here. City buses run along the beach road, and mornings are cooler and much less crowded than evenings.', 'Hyderabad', 'Visakhapatnam', 'vizag', 6, ['demo']],
  ['demo', 'beaches', 'story', 'An unplanned afternoon in Fort Kochi', 'My return bus was at 9 pm, so I left my bag at Vyttila and took the ferry across. Chinese fishing nets, a plate of fried fish, and back in time with sand still in my shoes.', '', '', 'kochi', 10, ['kavya', 'imran']],
  ['kavya', 'temples-heritage', 'story', 'Mysuru Palace with my grandmother', 'We took the morning bus, saw the palace slowly, and rested on the lawn. On Sunday evenings the palace is lit up, so we stayed for that and took a late bus home. She still talks about it.', 'Bengaluru', 'Mysuru', 'mysuru', 4, ['demo', 'arjun', 'imran']],
  ['imran', 'temples-heritage', 'question', 'Jaipur in two days: what would you skip?', 'I reach Sindhi Camp early on Saturday and leave on Sunday night. Amber Fort is fixed. What is worth the time after that, and what is not?', 'Delhi', 'Jaipur', null, 12, ['kavya']],
  ['kavya', 'first-time', 'tip', 'Your first sleeper bus, in five short points', '1. Lower berths are easier to climb into.\n2. Keep phone, wallet and ticket with you, not in the hold.\n3. Note the bus number before you get down at a stop.\n4. Use the washroom at every stop.\n5. Ask the staff to wake you before your dropping point.', '', '', null, 5, ['demo', 'arjun', 'imran']],
  ['arjun', 'first-time', 'question', 'Do you tell the operator when you will board late?', 'My train reaches Majestic only 15 minutes before the bus leaves. Is it better to call the operator, or to choose a later boarding point?', 'Bengaluru', 'Hyderabad', null, 16, ['demo']],
  ['demo', 'safety', 'tip', 'What I do on every solo night journey', 'I share the bus number and ticket with my family, sit closer to the front, and get down only where other passengers do. I also book a boarding point that is busy and well lit.', '', '', null, 2, ['kavya', 'arjun']],
  ['kavya', 'safety', 'story', 'Travelling with a toddler, and what I learned', 'Two seats were worth the money. We carried a small blanket, dry snacks and one new toy that she had not seen before. The bus staff kindly stopped earlier than planned when we needed it.', 'Chennai', 'Coimbatore', null, 9, ['demo']],
  ['arjun', 'food-packing', 'question', 'Which snacks survive a ten hour journey?', 'Chips turn to dust and bananas do not last in my bag. What do you carry that is still nice in the morning?', '', '', null, 7, ['imran', 'kavya']],
  ['demo', 'food-packing', 'tip', 'A packing order that saves time at stops', 'Pack in the reverse order of use. Shawl, water, snacks and medicine go on top in a small bag that stays with me. Everything else goes in the hold and stays closed until I arrive.', '', '', null, 12, ['arjun']],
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
  [13, 'demo', 'The river part of this road is the best. Sit on the left if you can.', []],
  [14, 'imran', 'Good point about Fridays. We found out at the gate.', []],
  [16, 'demo', 'Looking out of the front window works for me as well.', []],
  [20, 'arjun', 'The Sunday lights are worth waiting for.', []],
  [22, 'demo', 'The bus number tip saved me once at a stop with twenty buses.', []],
  [26, 'kavya', 'Roasted peanuts and dry chapati rolls always work for us.', []],
];

module.exports = { cities, routes, operators, services, plates, boards, members, posts, comments };
