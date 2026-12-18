/* ==========================================================================
   Dealership details. Edit these here; every page reads from this file.
   ========================================================================== */
window.ELEVATE_CONFIG = {
  name: 'Elevate Auto Sales',
  legalName: 'Elevate Auto Sales LLC',
  tagline: 'Drive Higher. Drive Better.', // as written on the banner

  phoneDisplay: '(773) 373-5448',
  phoneE164: '+17733735448',
  email: 'elevatellc47@gmail.com', // shown on the site; form emails go here too (leadAccessKey)

  address: {
    street: '5247 W 47th St',
    city: 'Chicago',
    state: 'IL',
    zip: '60638',
  },
  directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=5247+W+47th+St%2C+Chicago%2C+IL+60638',

  // Public legal pages, linked in the footer and in the forms' text message
  // boxes. They are plain pages in the terms-of-use/ and privacy-policy/
  // folders, so they open without JavaScript (Twilio's reviewers check them).
  termsUrl: 'terms-of-use/',
  privacyUrl: 'privacy-policy/',

  // Business hours in Chicago time, 24-hour "HH:MM". null means closed.
  timeZone: 'America/Chicago',
  hours: {
    sun: null,
    mon: ['10:00', '18:00'],
    tue: ['10:00', '18:00'],
    wed: ['10:00', '18:00'],
    thu: ['10:00', '18:00'],
    fri: ['10:00', '18:00'],
    sat: ['10:00', '18:00'],
  },

  // Home page hero video. With no sources, a placeholder shows instead.
  // Once the clip is ready (see README, "Adding a hero video"):
  //   sources: [{ src: 'assets/hero.mp4', type: 'video/mp4' }],
  //   poster: 'assets/hero-poster.jpg',
  heroVideo: {
    sources: [],
    poster: '',
  },

  // Photo shown in the hero until a video is added (also used as the video's
  // still frame when no poster is set). Current placeholder: free Unsplash
  // photo by Erik Mclean, https://unsplash.com/photos/4N_iP-NmaQg, saved at
  // 2000px wide. build.py embeds local images into the single-file preview.
  // position: which part of the photo stays visible when it's cropped.
  heroImage: {
    src: 'assets/hero-photo.jpg',
    position: 'center',
  },

  // The manager database (Supabase) that holds the cars and their photos.
  // Paste the Project URL and the publishable key from Supabase:
  // Project Settings > API Keys. The publishable key is meant to be public;
  // the database rules in supabase/setup.sql decide who can change anything.
  // Never put the secret (service role) key here. While these are empty, the
  // site reads data/inventory.json instead. See README, "Manager page".
  supabaseUrl: 'https://mzttfbpeeuzwfnblofxu.supabase.co',
  supabaseKey: 'sb_publishable_qDnywAAFzwU5RvTJhI4rkg_qrkn4F-s',

  // Where form submissions (leads) go. Web3Forms (web3forms.com, free up to
  // 250 a month, no account) emails each one to the inbox its access key was
  // made for. There's no activation step: enter elevatellc47@gmail.com at
  // web3forms.com, the key arrives in that inbox, and it goes between the
  // quotes below. The key isn't secret; all it can do is send form emails to
  // that one inbox, so it's fine in public code. Until it's filled in, forms
  // on the live site show the phone number instead of sending (credit
  // applications still save; only their alert email is skipped).
  // Nothing sends from the chat preview, a file, or localhost (see README,
  // "Form emails"). null turns sending off everywhere.
  leadEndpoint: 'https://api.web3forms.com/submit',
  leadAccessKey: '95076dee-5f83-4f3d-9551-ede2dccbe763',
};
