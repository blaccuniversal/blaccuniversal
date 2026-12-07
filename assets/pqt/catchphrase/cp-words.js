/* PQT · CATCHPHRASE word bank. 14 categories × 3 difficulties. The host can add, edit or remove
   words for a session from the Cards panel — anything typed there is layered on top of this
   built-in set (see cp-host.js mergeBank()), so hosts are never stuck with only what ships here. */
(function (root) {
  'use strict';
  root.CPWords = {
    'Movies & TV': {
      easy: ['Titanic', 'Frozen', 'Batman', 'Shrek', 'Moana', 'Aladdin', 'Friends', 'Avatar'],
      medium: ['Inception', 'The Office', 'Breaking Bad', 'Gladiator', 'The Godfather', 'Stranger Things', 'La La Land', 'Parasite'],
      hard: ['Rashomon', 'The Seventh Seal', 'Chinatown', 'Fargo', 'The Prestige', 'Memento', 'Oldboy', 'No Country for Old Men']
    },
    'Music & Artists': {
      easy: ['Guitar', 'Piano', 'Drums', 'Beyoncé', 'Rihanna', 'Adele', 'Karaoke', 'Playlist'],
      medium: ['Saxophone', 'Burna Boy', 'Fela Kuti', 'Vinyl Record', 'Symphony', 'Harmony', 'Afrobeats', 'Encore'],
      hard: ['Syncopation', 'Counterpoint', 'Crescendo', 'Falsetto', 'Arpeggio', 'Philharmonic', 'Polyrhythm', 'Glissando']
    },
    'Sports': {
      easy: ['Football', 'Basketball', 'Swimming', 'Boxing', 'Tennis', 'Goalkeeper', 'Referee', 'Marathon'],
      medium: ['Penalty Kick', 'Free Throw', 'Olympics', 'Grand Slam', 'Relay Race', 'Scoreboard', 'Champions League', 'Offside'],
      hard: ['Photo Finish', 'Hat-trick', 'Decathlon', 'Handicap', 'Pentathlon', 'Steeplechase', 'Power Play', 'Clean Sheet']
    },
    'Food & Drink': {
      easy: ['Pizza', 'Jollof Rice', 'Banana', 'Suya', 'Chocolate', 'Pancake', 'Smoothie', 'Sandwich'],
      medium: ['Plantain', 'Croissant', 'Stir Fry', 'Milkshake', 'Barbecue', 'Spaghetti', 'Pepper Soup', 'Casserole'],
      hard: ['Charcuterie', 'Fermentation', 'Marinade', 'Consommé', 'Soufflé', 'Vinaigrette', 'Caramelize', 'Julienne']
    },
    'Animals': {
      easy: ['Dog', 'Cat', 'Elephant', 'Lion', 'Monkey', 'Giraffe', 'Parrot', 'Rabbit'],
      medium: ['Chameleon', 'Dolphin', 'Porcupine', 'Flamingo', 'Kangaroo', 'Octopus', 'Pangolin', 'Cheetah'],
      hard: ['Platypus', 'Armadillo', 'Narwhal', 'Axolotl', 'Komodo Dragon', 'Tardigrade', 'Mongoose', 'Capybara']
    },
    'Famous People': {
      easy: ['Michael Jackson', 'Barack Obama', 'Einstein', 'Shakespeare', 'Oprah Winfrey', 'Nelson Mandela', 'Elon Musk', 'Serena Williams'],
      medium: ['Wole Soyinka', 'Chimamanda Adichie', 'Nina Simone', 'Usain Bolt', 'Frida Kahlo', 'Leonardo da Vinci', 'Marie Curie', 'Muhammad Ali'],
      hard: ['Fela Anikulapo Kuti', 'Toni Morrison', 'Kwame Nkrumah', 'Hypatia', 'Nikola Tesla', 'Ada Lovelace', 'Thurgood Marshall', 'Rosalind Franklin']
    },
    'Places & Travel': {
      easy: ['Lagos', 'Paris', 'Beach', 'Airport', 'Mountain', 'Island', 'London', 'Desert'],
      medium: ['Niagara Falls', 'Sahara Desert', 'Great Wall of China', 'Mount Everest', 'Amazon Rainforest', 'Dubai', 'Zanzibar', 'Machu Picchu'],
      hard: ['Timbuktu', 'Petra', 'Galápagos Islands', 'Socotra', 'Angkor Wat', 'Svalbard', 'Patagonia', 'Kilimanjaro']
    },
    'Technology': {
      easy: ['Phone', 'Laptop', 'Internet', 'Robot', 'Camera', 'Password', 'Keyboard', 'Charger'],
      medium: ['Artificial Intelligence', 'Bluetooth', 'Cloud Storage', 'Firewall', 'Algorithm', 'Satellite', 'Encryption', 'Server'],
      hard: ['Blockchain', 'Quantum Computing', 'Neural Network', 'Cybersecurity', 'Bandwidth', 'Middleware', 'Latency', 'API']
    },
    'Books & Literature': {
      easy: ['Harry Potter', 'Fairy Tale', 'Bible', 'Novel', 'Poem', 'Diary', 'Library', 'Bookworm'],
      medium: ['Things Fall Apart', 'Pride and Prejudice', 'Metaphor', 'Autobiography', 'Manuscript', 'Plot Twist', 'Anthology', 'Protagonist'],
      hard: ['Foreshadowing', 'Unreliable Narrator', 'Allegory', 'Bildungsroman', 'Stream of Consciousness', 'Soliloquy', 'Epistolary Novel', 'Denouement']
    },
    'Occupations': {
      easy: ['Doctor', 'Teacher', 'Chef', 'Pilot', 'Police Officer', 'Farmer', 'Nurse', 'Driver'],
      medium: ['Electrician', 'Accountant', 'Architect', 'Journalist', 'Surveyor', 'Pharmacist', 'Plumber', 'Photographer'],
      hard: ['Actuary', 'Cartographer', 'Anesthesiologist', 'Horticulturist', 'Lexicographer', 'Forensic Scientist', 'Notary Public', 'Sommelier']
    },
    'Nature & Science': {
      easy: ['Rainbow', 'Volcano', 'Gravity', 'Lightning', 'Ocean', 'Sunrise', 'Earthquake', 'Oxygen'],
      medium: ['Photosynthesis', 'Ecosystem', 'Hurricane', 'Glacier', 'Evaporation', 'Magnetic Field', 'Greenhouse Effect', 'Erosion'],
      hard: ['Biodiversity', 'Tectonic Plates', 'Mitochondria', 'Thermodynamics', 'Electromagnetism', 'Photon', 'Quantum Entanglement', 'Entropy']
    },
    'Everyday Objects': {
      easy: ['Umbrella', 'Chair', 'Spoon', 'Mirror', 'Pillow', 'Candle', 'Bucket', 'Ladder'],
      medium: ['Thermostat', 'Extension Cord', 'Clothesline', 'Stapler', 'Flashlight', 'Doormat', 'Whisk', 'Padlock'],
      hard: ['Carabiner', 'Protractor', 'Tourniquet', 'Vernier Caliper', 'Grommet', 'Plumb Bob', 'Spirit Level', 'Awl']
    },
    'History & Events': {
      easy: ['Independence Day', 'World War', 'Pyramids', 'King', 'Revolution', 'Slavery', 'Election', 'Coronation'],
      medium: ['Industrial Revolution', 'Berlin Wall', 'Civil Rights Movement', 'Cold War', 'Renaissance', 'Colonization', 'Great Depression', 'Treaty'],
      hard: ['Scramble for Africa', 'Magna Carta', 'Trans-Atlantic Slave Trade', 'Non-Aligned Movement', 'Congress of Vienna', 'Defenestration', 'Perestroika', 'Decolonization']
    },
    'Games & Toys': {
      easy: ['Puzzle', 'Chess', 'Balloon', 'Kite', 'Domino', 'Marbles', 'Yo-yo', 'Jigsaw'],
      medium: ['Scrabble', 'Rubik’s Cube', 'Hopscotch', 'Monopoly', 'Charades', 'Checkers', 'Frisbee', 'Hide and Seek'],
      hard: ['Mahjong', 'Backgammon', 'Cat’s Cradle', 'Tangram', 'Jenga Tower', 'Sudoku', 'Crossword Cryptic', 'Trivia Night']
    }
  };
})(this);
