# Adventurer's Ledger

A phone app for D&D 5e (2014 rules): build characters, play them at the table, run encounters with monsters, and play together with friends, peer to peer.

**Open it:** the GitHub Pages link for this repository. On a phone, use **Add to Home Screen** to install it like an app.

## What's in it

- **Characters:** build any 5e character by hand, or roll a random one up to a level you choose. Track HP, spell slots, class resources, rests, conditions and combat, with animated dice.
- **Class powers:** a tab that appears only when a character has something to use, named for the class (Sorcery, Pact, Ki, Tactics, Divine and so on, or Powers for a multiclass character, with every class's powers in one place). Metamagic and Flexible Casting, eldritch invocations, ki, maneuvers, Channel Divinity, smites, Bardic Inspiration, runes, infusions and more, with their costs tracked.
- **Leveling:** take average HP, roll in the app, take the maximum, or type in your own roll.
- **DM tab:** an encounter tracker for your party, other players and monsters, with initiative order, HP, AC and conditions.
- **Running a fight as the DM:** tap any creature in the encounter to open its combat options under its row. Monsters and NPCs get their attacks, recharge abilities, legendary actions, spells with slots, reactions, grapples and shoves; pick one, pick targets, roll, adjust, apply. Your own characters, and any player's character whose app has disconnected, get the full player menus. When that player comes back, their app picks up what changed. Next turn opens whoever is up.
- **Random monsters:** roll a fight matched to the party's level and an easy-to-deadly difficulty, or by CR and type, with optional twists that change a monster's abilities. They exist only in that encounter unless you save one.
- **Monsters:** 334 stat blocks from the free 5e rules (SRD 5.1), plus monsters you make yourself. Roll their attacks against AC, and their breath weapons and other saving-throw actions against several targets at once.
- **Play online:** the DM hosts a campaign and gets a 6-letter code. Players join with the code and pick a character.
- **Table combat:** the DM taps **Start combat**. Every player sees the encounter (turn order, whose turn, health) and gets asked for initiative. On their turn, players tap Action, Bonus, Reaction or Free to see everything they can do (attacks, spells, class powers, standard actions, potions), pick one, and choose who it affects: the DM's app checks the roll against the target's AC (players never see monster AC), rolls monsters' saving throws, and applies the damage, healing and conditions to its encounter. Grapples and shoves are rolled against the target too. The DM moves turns and rounds, and can lock players' apps to combat (no building, gear, rests or switching characters) until combat ends.
- **Big moments:** full-screen animations when combat starts and ends, and for death saves (success, failure, natural 1, natural 20, stable, fallen).

- **Death:** monsters and NPCs die at 0 HP; characters fall unconscious and make death saves. Tap a creature's Details to switch that (knock a monster out, or let an NPC make death saves). Turns skip the dead. Power Word Kill, Power Word Stun, Divine Word and the spells that raise the dead check the target's current HP and apply themselves.

## How playing online works

- It works across phones, tablets and computers in any mix. Devices connect **directly to each other** (WebRTC) when they can; the free PeerJS service only introduces them. Nobody needs an account.
- When two devices can't reach each other directly (mobile data, guest or work Wi-Fi), a **backup route** takes over after a few seconds. It passes the same messages through free public message servers (MQTT brokers run by Eclipse, shiftr.io, EMQX and HiveMQ), encrypted with a key made from the campaign code. Share the code only with your players.
- **Copy invite link** on the DM tab gives a link that opens the join screen with the code filled in. Characters are saved on each device, so bring yours over with Build > Import & backup if you made it somewhere else.
- **Nobody's app changes anyone else's data.** Each player's app sends a live copy of its character to the DM every 5 seconds. The DM's app sends requests (damage, healing, temp HP, conditions), and the player's app applies them to its own character, with a message each time.
- **The DM's app has to be open** for players to be connected. Requests wait in the DM's app until the player's app takes them, so a player who was away catches up when they reconnect.
- If a player can't connect, check that the DM's app is open, that both devices show the same web address, and that both have been reloaded since the last update.

## Saving

Everything is saved in the browser on each device. To move characters to another device or keep a copy, use **Build > Import & backup**. Clearing the browser's site data deletes them, so keep a backup.

## Putting it online with GitHub Pages

1. Upload these files to a GitHub repository (keep the folders).
2. In the repository, open **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick the `main` branch and the `/ (root)` folder, and save.
4. After a minute or two, the page shows your link, like `https://<your-name>.github.io/<repository>/`.

The app has to be opened from a web address (GitHub Pages or any web server). Opening `index.html` straight from a downloaded folder won't load the rules data.

## Credits

This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

Monster data converted from the [5e-database](https://github.com/5e-bits/5e-database) project (MIT License). Peer-to-peer connections by [PeerJS](https://peerjs.com) (MIT License).

## Updating

When you change any file, change the `?v=` number on the script tags in `index.html` too. Browsers then load every script fresh instead of mixing old and new ones, and the DM tab shows the number.
