// What tank commanders say last. Grouped by what got them; 'any' fits all.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var WORDS = {
        any: [
            'Was that ours?', 'I can see my house from here. No. I could.', 'Tell the insurance it was hail.', 'They said this was a desk job.', 'The manual says this cannot happen.',
            'Put me down for Thursday.', 'I left the oven on. All of them.', 'We had them exactly where they wanted us.', 'Somebody write this down. Not that. This.', 'It is only a flesh wound. It is all flesh wound.',
            'I should have become a florist.', 'Remind me to duck. Next time.', 'Good news: the noise has stopped.', 'We are pleased to announce a crater.', 'Technically, I am still in charge here.',
            'Is it warm in here?', 'I regret nothing. Well. The parking.', 'Who had "Tuesday" in the pool?', 'My other tank is also on fire.', 'It looked bigger in the brochure.',
            'Do we get the deposit back?', 'This is why we cannot have nice hills.', 'At least the sheep are fine.', 'Please rate your war from one to five.', 'I demand a recount.',
            'Tell them I was taller.', 'And I had just cleaned it.', 'One more day to retirement. Oh.', 'That is coming out of somebody\'s pay.', 'You may now remove your helmets.'
        ],
        self: ['In my defence, I aimed.', 'We have met the enemy. He signs my leave.', 'Tell them it was the other side.', 'Wrong end. It is always the wrong end.', 'I would like to report an incident. Me.', 'Bullseye. Technically.'],
        fall: ['The ground was here a minute ago.', 'It is not the fall. It is the committee afterwards.', 'We are going down in the polls.', 'Mind the gap.', 'Somebody has moved the floor.'],
        fire: ['Medium rare, please.', 'I said fire. I did not say on what.', 'We are a warm and welcoming crew.', 'No smoking. Oh well.'],
        magma: ['The brochure said thermal spa.', 'It is a dry heat.', 'Do not touch anything. Especially the floor.', 'I have been told to go to a warmer place.'],
        lava: ['The floor is lava. Nobody listens.', 'It is a dry heat.', 'We are melting under questioning.'],
        drowning: ['It is a tank. It holds water beautifully.', 'I asked for a bath, singular.', 'Periscope. Why have we no periscope?', 'Glub.'],
        acid: ['It says here: rinse thoroughly.', 'We are losing depth of character.', 'Something I ate. No. Something ate me.'],
        lightning: ['Who put the flagpole on?', 'I have had a sudden idea.', 'Shocking service.'],
        piano: ['B flat.', 'I have always been fond of music.', 'It was not even in tune.', 'Somebody tell the pianist.'],
        duck: ['Do not put duck on the form.', 'It squeaked. That is all I know.', 'We trained for everything else.'],
        kick: ['Was that a kangaroo?', 'It had gloves on. That is something.', 'They will not believe this at home.'],
        meteor: ['The dinosaurs left no notes either.', 'I made a wish. It came.'],
        'rail gun': ['There is a draught in here.', 'It went through. Like the budget.', 'I can see daylight. Both sides.'],
        drones: ['Swat it. Swat it!', 'I thought they were delivering lunch.'],
        cold: ['Cool it, they said.', 'I shall be here until spring.'],
        twister: ['There is no place like home. Anywhere.', 'I have always wanted to travel.'],
        beam: ['Forgot the sunscreen.', 'Finally, some light at the end.'],
        hole: ['I am told time slows down. It does not.', 'Space is mostly paperwork.'],
        arrow: ['Arrows. In this day and age.', 'I appear to have been subscribed to arrows.'],
        ball: ['Beaten by a museum.', 'That thing is four hundred years old.']
    };
    // what the rules call it -> which list
    var SAME = { drowned: 'drowning', crushed: 'hole', boulder: 'ball', stone: 'ball', ballista: 'arrow', bolt: 'lightning', sunbeam: 'beam', arrows: 'arrow', cannonball: 'ball', grapeshot: 'ball', kangaroo: 'kick', burn: 'fire', quake: 'fall' };
    var said = [];

    // why: the cause as the numbers over the tanks give it; self: its own shot
    function last(why, self, rng) {
        rng = rng || Math.random;
        var own = self ? WORDS.self : WORDS[SAME[why] || why];
        var list = own && rng() < 0.8 ? own : WORDS.any;
        var fresh = list.filter(function (w) { return said.indexOf(w) < 0; });
        if (!fresh.length) fresh = WORDS.any.filter(function (w) { return said.indexOf(w) < 0; });
        var w = fresh[Math.floor(rng() * fresh.length)] || WORDS.any[0];
        said.push(w);
        if (said.length > 24) said.shift();
        return w;
    }

    SE.words = { WORDS: WORDS, last: last };
})(window.SE);
