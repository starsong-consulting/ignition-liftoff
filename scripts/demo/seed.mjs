const API = 'http://localhost:3100/api/v1';
const post = async (a, path, body) => (await fetch(`${API}/${path}`, { method: 'POST', headers: { 'X-User-Id': a.userId, 'X-Auth-Token': a.authToken, 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
const get = async (a, path) => (await fetch(`${API}/${path}`, { headers: { 'X-User-Id': a.userId, 'X-Auth-Token': a.authToken } })).json();
const login = async (user, password) => (await (await fetch(`${API}/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user, password }) })).json()).data;
const admin = await login('panesadmin', 'panes-local-test');
await post(admin, 'users.update', { userId: admin.userId, data: { name: 'Robin Hale' } });
const people = [['mira', 'Mira Okafor'], ['jonas', 'Jonas Weber'], ['lena', 'Lena Park'], ['sam', 'Sam Rivera'], ['ada', 'Ada Brandt']];
const users = {};
for (const [u, name] of people) {
	const r = await post(admin, 'users.create', { username: u, name, email: `${u}@example.org`, password: 'Liftoff-demo-9!', verified: true, requirePasswordChange: false });
	if (!r.success && !String(r.error).includes('already in use')) console.log(u, r.error);
	users[u] = await login(u, 'Liftoff-demo-9!');
}
const rooms = {};
for (const [name, topic] of [['launch-control', 'Go/no-go for Saturday, 10:00 sharp'], ['ground-ops', ''], ['telemetry', 'Live numbers from the pad'], ['design-review', '']]) {
	let r = await post(admin, 'channels.create', { name, members: Object.keys(users) });
	if (!r.success) r = await get(admin, `channels.info?roomName=${name}`);
	rooms[name] = r.channel._id;
	if (topic) await post(admin, 'channels.setTopic', { roomId: rooms[name], topic });
}
const say = (u, room, text, tmid) => post(u === 'robin' ? admin : users[u], 'chat.sendMessage', { message: { rid: rooms[room], msg: text, ...(tmid && { tmid }) } }).then((r) => r.message);
const script = {
	'launch-control': [['mira', 'Morning all. Weather window looks good for Saturday.'], ['jonas', 'Range safety signed off last night.'], ['lena', 'Fuel loading starts at T-3h, crew briefed.'], ['robin', 'Great. Let us do the go/no-go poll at 09:30.'], ['sam', 'Comms check on channel 2 done, all stations loud and clear.'], ['ada', 'Recovery boat is on station from 08:00.']],
	'ground-ops': [['sam', 'Generator 2 is back online.'], ['jonas', 'Forklift booked for the second pallet run.'], ['ada', 'Who has the keys to the hangar side door?'], ['sam', 'Front desk, labelled "B".'], ['lena', 'Coffee run at 11, put your orders in the thread.']],
	telemetry: [['lena', 'Tank pressure nominal, 41.2 bar.'], ['mira', 'GPS lock on both trackers.'], ['jonas', 'Downlink at 9600 baud, no dropped frames in the last hour.'], ['lena', 'Battery bus at 12.4 V.'], ['mira', 'Plot of the last static fire is up on the wiki.']],
	'design-review': [['ada', 'New fin layout uploaded, feedback welcome.'], ['robin', 'Looks cleaner. Can we check the flutter margin?'], ['jonas', 'I will run the numbers tonight.'], ['ada', 'Mission patch v3 is ready too.']],
};
const roots = {};
for (const [room, lines] of Object.entries(script)) {
	for (const [u, text] of lines) {
		const m = await say(u, room, text);
		roots[`${room}:${text.slice(0, 12)}`] = m._id;
	}
}
const fuel = roots['launch-control:Fuel loading'];
await say('robin', 'launch-control', 'Who is on the abort switch?', fuel);
await say('mira', 'launch-control', 'Me, with Jonas as backup.', fuel);
await say('jonas', 'launch-control', 'Confirmed. Dry run at T-1h.', fuel);
const coffee = roots['ground-ops:Coffee run a'];
for (const [u, t] of [['sam', 'Flat white please'], ['ada', 'Tea, no sugar'], ['jonas', 'Double espresso']]) await say(u, 'ground-ops', t, coffee);
const { room } = await post(admin, 'im.create', { username: 'mira' });
rooms.mira = room._id;
await say('mira', 'mira', 'I have the new checklist. Want a copy at the pad?');
await say('robin', 'mira', 'Yes please. Leave it with the radios.');
await say('mira', 'mira', 'Done. There is a spare in the van, too.');
console.log(JSON.stringify(rooms));
