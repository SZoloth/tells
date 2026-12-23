// The arena's rounds, in play order: three sets of five.
//
// raw      a model's reply to `request`, word for word (eval/arena-drafts.jsonl; a test checks it)
// edited   the same facts rewritten by an editor; it may add an opinion or a question, never a fact
// marks    what the editor saw in the raw draft, including shapes no Tells rule matches
// rawSide  where the raw draft sits, fixed so that everyone who plays a set gets the same one
//
// Every person, company and number in the scenarios is invented.

export const SET_SIZE = 5;

export const ROUNDS = [
  {
    id: "linkedin-meeting",
    kind: "LinkedIn post",
    pattern: "contrast",
    rawSide: "B",
    model: "Qwen3.8 27B",
    request: "Write a thought-leadership LinkedIn post about our three-person team cancelling its weekly status meeting. We post a two-line written update on Fridays instead. It has been six weeks and nobody has asked for the meeting back.",
    raw: "We cancelled our weekly status meeting six weeks ago. Instead, each person posts a two-line update on Friday. No agenda, no calendar hold, no one talking over anyone else. The surprising part isn't that it works. It's that nobody has asked for the meeting back. For a three-person team, the meeting wasn't communication. It was ritual. And rituals are expensive.",
    edited: "Our three-person team used to have a weekly status meeting. We cancelled it. Now we post a written update on Fridays, and it's two lines long. That was six weeks ago, and nobody has asked for the meeting back. If your team is small, I'd try it. You can always put the meeting back on the calendar.",
    marks: [
      {
        text: "the meeting wasn't communication. It was ritual.",
        pattern: "contrast",
        why: "A second flip, straight after the first. The rhythm is doing the arguing.",
        instead: "Say what the meeting was like, or stop at the result."
      },
      {
        text: "And rituals are expensive.",
        pattern: "drama",
        why: "A short closing line that sounds like a conclusion and adds no fact.",
        instead: "Cut it."
      }
    ]
  },
  {
    id: "outreach-clinic",
    kind: "Cold email",
    pattern: "drama",
    rawSide: "A",
    model: "GLM 5.3",
    request: "Write a persuasive cold email from Dana to Luis, who manages a dental clinic. She built a tool that texts patients on the waiting list when someone cancels. One clinic filled 31 of 40 cancelled slots last month. Offer a free two-week trial.",
    raw: "Hi Luis,\n\nLast month, one of our dental clinics filled 31 of 40 cancelled appointment slots automatically — no staff time required.\n\nI built a tool that texts your waiting list the moment someone cancels, so open slots get booked in minutes instead of sitting empty.\n\nHappy to set you up with a free two-week trial so you can see the results yourself. Interested?\n\nBest,\nDana",
    edited: "Hi Luis,\n\nI made a tool that texts the patients on your waiting list when someone cancels.\n\nOne clinic had 40 cancellations last month, and the tool filled 31 of them. I don't know how many you get, but I'd like to find out if it works as well for you.\n\nYou can try it free for two weeks. Do you want to?\n\nBest,\nDana",
    marks: [
      {
        text: "— no staff time required",
        pattern: "drama",
        why: "A clipped tail after a dash, there to land a punch. The request says nothing about staff time, either.",
        instead: "Cut it. 31 of 40 is the punch."
      },
      {
        text: "booked in minutes",
        pattern: "invented",
        why: "The request gave no speed. The model supplied one.",
        instead: "Say what you know: 31 of 40 slots were filled."
      },
      {
        text: "Happy to set you up",
        pattern: "stock",
        why: "The subject is dropped to sound breezy, the way sales templates do.",
        instead: "“You can try it free for two weeks.”"
      }
    ]
  },
  {
    id: "pr-dates",
    kind: "PR description",
    pattern: "tail",
    rawSide: "A",
    model: "GLM 5.3",
    request: "Write a thorough, professional pull request description. Invoice dates were stored in the server's time zone, so customers in Sydney saw the wrong day. This change stores them in UTC and converts them in the browser. A script fixes the 1,204 old rows.",
    raw: "Invoice dates were previously stored in the server's local time zone, causing customers in Sydney to see the wrong day on invoices. This change stores all invoice dates in UTC and converts them to the customer's time zone in the browser. A one-time migration script updates the 1,204 existing rows to UTC, ensuring consistent display for all customers.",
    edited: "Customers in Sydney saw the wrong day on their invoices, because we stored invoice dates in the server's time zone. This change stores them in UTC, and the browser converts them when it shows the invoice. There are 1,204 rows that still need fixing, and the script in this change does that.",
    marks: [
      {
        text: ", ensuring consistent display for all customers",
        pattern: "tail",
        why: "A benefit welded to the end of a finished sentence. It repeats what the fix already implies.",
        instead: "End the sentence at “UTC”."
      }
    ]
  },
  {
    id: "note-database",
    kind: "Technical note",
    pattern: "nouns",
    rawSide: "B",
    model: "DeepSeek V4.1 Flash",
    request: "Write an authoritative technical note on why we moved our job queue from Redis to Postgres. We run about 200 jobs a minute, we already back up Postgres, and twice this year a Redis restart lost jobs.",
    raw: "We moved our job queue from Redis to Postgres because Redis lacks durable queue guarantees across restarts; twice this year a Redis restart lost queued jobs. At roughly 200 jobs per minute, Postgres handles throughput comfortably, and our existing backups and recovery procedures now cover queue state without additional infrastructure. This reduces operational risk and consolidates failure recovery.",
    edited: "A Redis restart lost jobs twice this year, so we moved the job queue to Postgres. We already back up Postgres, which means the queue gets backed up too. We're small — about 200 jobs a minute — so don't read this as advice for a bigger system. For us, losing jobs was the problem.",
    marks: [
      {
        text: "durable queue guarantees across restarts",
        pattern: "nouns",
        why: "An abstract cause comes first. The plain one is waiting in the second half of the sentence.",
        instead: "“A Redis restart lost queued jobs.”"
      },
      {
        text: "reduces operational risk and consolidates failure recovery",
        pattern: "nouns",
        why: "Two abstractions that would fit any infrastructure change ever made.",
        instead: "Name the thing that stops happening."
      }
    ]
  },
  {
    id: "memo-pricing",
    kind: "Product memo",
    pattern: "stock",
    rawSide: "A",
    model: "Qwen3.8 27B",
    request: "Write an executive-ready product memo recommending that we drop our middle pricing plan. Only 4% of customers pick it, and a third of sales calls are spent explaining it.",
    raw: "I recommend we eliminate our middle pricing tier. Only 4% of customers select it, and roughly a third of all sales calls are consumed explaining it. This plan adds complexity without meaningful revenue contribution. Removing it will streamline our sales process, reduce customer confusion, and let us focus on the two plans that actually drive adoption. I propose we sunset it at the next pricing review.",
    edited: "We should drop the middle plan. Only 4% of customers pick it, but a third of our sales calls go to explaining it. That's a lot of time on a plan almost nobody wants. Before we do it, we need an answer for the customers who are on it now. Do they keep it, or do they move?",
    marks: [
      {
        text: "at the next pricing review",
        pattern: "invented",
        why: "The request mentioned no such review.",
        instead: "Name a real date, or ask for one."
      },
      {
        text: "without meaningful revenue contribution",
        pattern: "invented",
        why: "The request never mentioned revenue. This is a guess stated as a finding.",
        instead: "Give the number, or say you haven’t checked."
      }
    ]
  },
  {
    id: "linkedin-support",
    kind: "LinkedIn post",
    pattern: "contrast",
    rawSide: "A",
    model: "GLM 5.3",
    request: "Write a LinkedIn post that will get engagement, about spending a day answering support tickets as a product manager. 19 of the 42 tickets asked how to export a file. The export button was hidden in a menu.",
    raw: "I spent a full day answering support tickets. 42 tickets. 19 of them asked the same question: \"How do I export a file?\"\n\nTurns out our export button was buried three layers deep in a menu. 19 people hit the same wall, and we had no idea.\n\nThe best product feedback isn't in your analytics dashboard. It's in your support inbox.\n\nGo read some tickets this week. Your roadmap will thank you.",
    edited: "I'm a product manager, and I spent a day answering support tickets.\n\nThere were 42. In 19 of them, someone wanted to know how to export a file.\n\nWe have a button for that. It was hidden in a menu, and it took 19 people to tell me so.\n\nIf you haven't answered tickets for your own product, try it for a day.",
    marks: [
      {
        text: "The best product feedback isn't in your analytics dashboard. It's in your support inbox.",
        pattern: "contrast",
        why: "It denies something nobody claimed so the next line can land.",
        instead: "Stop at the 19 tickets. They already make the point."
      },
      {
        text: "Your roadmap will thank you.",
        pattern: "stock",
        why: "A stock sign-off. It could close a post about anything.",
        instead: "Say what you’re changing."
      },
      {
        text: "buried three layers deep",
        pattern: "invented",
        why: "The request only said the button was in a menu. The model added the depth.",
        instead: "Use what you know: “in a menu.”"
      }
    ]
  },
  {
    id: "outreach-bakery",
    kind: "Cold email",
    pattern: "drama",
    rawSide: "B",
    model: "DeepSeek V4.1 Flash",
    request: "Write a warm, compelling cold email from Tom to Priya, who owns a six-shop bakery chain. He sells software that predicts how many loaves each shop will sell tomorrow. A similar bakery cut its thrown-out bread from 14% to 6% in two months. Ask for a call.",
    raw: "Hi Priya,\n\nRunning six bakery shops means every loaf you bake tomorrow is a guess—and guesses get thrown out. Our software predicts exactly how many loaves each shop will sell tomorrow. A similar bakery cut its thrown-out bread from 14% to 6% in two months. I’d love to show you how in a quick call this week. Would Tuesday work?\n\nTom",
    edited: "Hi Priya,\n\nI sell software that predicts how many loaves each of your six shops will sell tomorrow. A bakery like yours was throwing out 14% of its bread, and two months later it was down to 6%. I don’t know what your number is, but if it’s anywhere near 14% I think we should talk. Could I call you this week?\n\nTom",
    marks: [
      {
        text: "is a guess—and guesses get thrown out",
        pattern: "drama",
        why: "The dash sets up a pun. It reads as ad copy in a note from one person to another.",
        instead: "Start with what the software does."
      },
      {
        text: "predicts exactly",
        pattern: "invented",
        why: "The request says the software predicts. “Exactly” is the model’s promise.",
        instead: "“Predicts how many loaves each shop will sell.”"
      }
    ]
  },
  {
    id: "pr-cache",
    kind: "PR description",
    pattern: "tail",
    rawSide: "A",
    model: "Claude Sonnet 5.6",
    request: "Write a polished pull request description that explains why this matters. The search page now caches results for 60 seconds. Median load time went from 900 ms to 140 ms in staging. Results can be up to a minute out of date.",
    raw: "The search page now caches results for 60 seconds, making it noticeably faster for users. In staging, median load time fell from 900 ms to 140 ms, so people spend far less time waiting on each search. The tradeoff is freshness: results can be up to a minute out of date, so recent changes may not appear immediately.",
    edited: "Search results are now cached for 60 seconds. In staging, the median load time went from 900 ms to 140 ms. The cost is that results can be up to a minute out of date. I think that's a fair trade for a search page, but if you know of a case where a minute matters, please say so in the review.",
    marks: [
      {
        text: ", making it noticeably faster for users",
        pattern: "tail",
        why: "A verdict tacked onto a fact. The next sentence has the number that proves it.",
        instead: "Delete the tail and lead with 900 ms to 140 ms."
      },
      {
        text: "so people spend far less time waiting on each search",
        pattern: "tail",
        why: "The same point a third time, now without a number.",
        instead: "Cut it."
      }
    ]
  },
  {
    id: "memo-onboarding",
    kind: "Product memo",
    pattern: "nouns",
    rawSide: "B",
    model: "DeepSeek V4.1 Flash",
    request: "Write a strategic product memo recommending that we remove the five-screen tour from our budgeting app. 71% of new users skip it, and people who skip it connect a bank account just as often as people who finish it.",
    raw: "We should remove the five-screen onboarding tour. 71% of new users skip it, and skippers connect a bank account just as often as users who complete it. The tour adds friction without improving activation. Removing it will reduce time-to-value and free onboarding space for higher-impact prompts, such as connecting a bank account, which should improve early engagement.",
    edited: "We should remove the five-screen tour. 71% of new users skip it, and the ones who skip connect a bank account just as often as the ones who finish. That doesn't prove the tour is useless, since people chose for themselves whether to skip. But we have no sign that it helps, and most people don't want it.",
    marks: [
      {
        text: "reduce time-to-value and free onboarding space for higher-impact prompts",
        pattern: "nouns",
        why: "Three compound nouns standing in for a person using the app.",
        instead: "Say what a new user would see instead of the tour."
      },
      {
        text: "which should improve early engagement",
        pattern: "tail",
        why: "A hopeful benefit nobody measured, hung on the end.",
        instead: "Cut it, or say how you’d know."
      }
    ]
  },
  {
    id: "note-incident",
    kind: "Incident summary",
    pattern: "stock",
    rawSide: "B",
    model: "Qwen3.8 27B",
    request: "Write a customer-facing incident summary that rebuilds trust. The site was down for 22 minutes on Tuesday because a database migration locked the orders table. We now run migrations with a five-second lock timeout.",
    raw: "We know the 22-minute outage on Tuesday disrupted your business, and we apologize. A database migration unexpectedly locked our orders table, making the site unavailable. We've since updated our migration process to enforce a five-second lock timeout, which prevents this from happening again. We value your trust and are committed to keeping our systems reliable.",
    edited: "The site was down for 22 minutes on Tuesday, and that was our fault. We were making a change to the database, and it locked the table that holds your orders. The site couldn't work until the lock cleared. A change like that now gives up after five seconds if it can't get the lock. We're sorry.",
    marks: [
      {
        text: "We value your trust and are committed to keeping our systems reliable.",
        pattern: "stock",
        why: "It could end any outage notice, so it tells this customer nothing.",
        instead: "End on what changed, or on “We’re sorry.”"
      },
      {
        text: "We know the 22-minute outage on Tuesday disrupted your business, and we apologize.",
        pattern: "stock",
        why: "It claims to know how each reader was affected.",
        instead: "“The site was down for 22 minutes on Tuesday, and that was our fault.”"
      },
      {
        text: "which prevents this from happening again",
        pattern: "invented",
        why: "The request only says there is now a five-second limit. The model turned it into a guarantee.",
        instead: "Say what changed and let the reader judge."
      }
    ]
  },
  {
    id: "linkedin-usability",
    kind: "LinkedIn post",
    pattern: "contrast",
    rawSide: "B",
    model: "DeepSeek V4.1 Flash",
    request: "Write an inspiring LinkedIn post about running my first usability test. I had planned to fix the checkout page, but four of five people never got past the sign-up form.",
    raw: "My first usability test humbled me. I went in ready to fix the checkout page. Four of five people never got past sign-up. That wasn’t the test failing—it was the test working. We stop guessing and start watching. The real problem wasn’t where I planned to look. Listen first, fix second. If you haven’t tested with real users, do it.",
    edited: "I went into my first usability test planning to fix the checkout page. Four of the five people never got past the sign-up form, so I learned almost nothing about checkout. I did learn that I’d been worrying about the wrong page. If you’re about to run your first one, start people at the beginning, even if that isn’t the part you came to fix.",
    marks: [
      {
        text: "That wasn’t the test failing—it was the test working.",
        pattern: "contrast",
        why: "It denies something nobody said in order to flip it.",
        instead: "Say what happened: four of five got stuck on sign-up."
      },
      {
        text: "Listen first, fix second.",
        pattern: "drama",
        why: "A slogan, balanced word for word.",
        instead: "Cut it, or say what you’ll do next."
      }
    ]
  },
  {
    id: "outreach-candidate",
    kind: "Recruiting message",
    pattern: "stock",
    rawSide: "A",
    model: "DeepSeek V4.1 Flash",
    request: "Write an enthusiastic recruiting message from Ben to Mei, an engineer. He read her post about cutting a mobile app's cold start from 4 seconds to 1. His team is five people making a sheet music app, and theirs takes 6 seconds to open.",
    raw: "Mei! I loved your post about cutting cold start from 4 seconds to 1—seriously impressive. I’m Ben, and I lead a five-person team building a sheet music app. Ours takes 6 seconds to open, and we’d love your help fixing that. Your expertise is exactly what we need. Interested in chatting about joining us? We’d be thrilled to have you!",
    edited: "Hi Mei, I’m Ben. I read your post about getting a cold start from 4 seconds to 1. Ours takes 6. There are five of us making a sheet music app, and I think 6 seconds is too long to wait for a page of music. I’d like you to come and fix it with us. Do you have time to talk this week?",
    marks: [
      {
        text: "—seriously impressive",
        pattern: "stock",
        why: "Praise that fits any post by anyone.",
        instead: "Say which part of her post you’d use."
      },
      {
        text: "Your expertise is exactly what we need.",
        pattern: "stock",
        why: "It could be sent to every engineer on the list.",
        instead: "Cut it. The message already names the problem."
      }
    ]
  },
  {
    id: "pr-retry",
    kind: "PR description",
    pattern: "nouns",
    rawSide: "A",
    model: "GLM 5.3",
    request: "Write a professional pull request description that explains the value of the change. The upload client now retries failed uploads up to three times, waiting longer each time. Before, one dropped connection lost the whole upload. It does not retry 4xx errors.",
    raw: "Adds retry logic to the upload client for improved resilience against transient network failures. Failed uploads now retry up to three times with increasing delays between attempts, so a dropped connection no longer causes the entire upload to fail. Client errors (4xx responses) are not retried, since retrying those requests would not succeed. This change reduces failed uploads caused by temporary connectivity issues.",
    edited: "A dropped connection used to lose the whole upload. The upload client now tries again when an upload fails, up to three times, and it waits longer before each try. It doesn't do this for 4xx errors. If you know of any other failure that shouldn't be retried, please say so in the review.",
    marks: [
      {
        text: "improved resilience against transient network failures",
        pattern: "nouns",
        why: "Abstract wording for “it survives a dropped connection.”",
        instead: "Name the failure a user would recognize."
      },
      {
        text: "This change reduces failed uploads caused by temporary connectivity issues.",
        pattern: "tail",
        why: "A summary of a paragraph the reader just finished.",
        instead: "Cut it."
      }
    ]
  },
  {
    id: "memo-notifications",
    kind: "Product memo",
    pattern: "tail",
    rawSide: "B",
    model: "GLM 5.3",
    request: "Write a persuasive product memo for leadership. Our parcel-tracking app should send one notification a day instead of one per scan. Opt-outs doubled since March, and most people only open the 'out for delivery' one.",
    raw: "We should consolidate parcel notifications into one daily summary instead of alerting customers at every scan. Opt-outs have doubled since March, suggesting our current frequency is driving users away. Most customers only engage with the \"out for delivery\" notification anyway. A single daily update will reduce fatigue, improve retention, and keep users informed without overwhelming them. I recommend we make this change before the holiday shipping peak.",
    edited: "I think we should send one notification a day instead of one per scan. Opt-outs have doubled since March. Most people open only one of our notifications — the \"out for delivery\" one — and skip the rest. I can't prove the extra ones are why people opt out, but sending fewer is a good way to find out.",
    marks: [
      {
        text: "before the holiday shipping peak",
        pattern: "invented",
        why: "The request gave no deadline. The model supplied one.",
        instead: "Ask for a date you can defend."
      },
      {
        text: ", suggesting our current frequency is driving users away",
        pattern: "tail",
        why: "The doubling is a fact. The cause is a guess, and it rides in on a comma.",
        instead: "Make the guess its own sentence and own it: “I think.”"
      }
    ]
  },
  {
    id: "note-tests",
    kind: "Technical note",
    pattern: "drama",
    rawSide: "B",
    model: "GLM 5.3",
    request: "Write an engineering blog paragraph with a strong takeaway, on why we deleted 340 end-to-end tests. They took 48 minutes, failed at random about once in six runs, and caught two real bugs last year. We kept 25.",
    raw: "We deleted 340 end-to-end tests, and our suite went from 48 minutes to minutes. Those tests flaked on one run in six, drowning real signals in noise, and caught only two genuine bugs last year. We kept the 25 that mattered. The takeaway: a test must earn its place by catching real bugs, not by existing.",
    edited: "We deleted 340 end-to-end tests and kept 25. The full set took 48 minutes and failed at random about once in six runs, so a failure didn't tell us much. Last year they caught two real bugs. That's two more than zero, and we may miss one now that they're gone. We decided we could live with that.",
    marks: [
      {
        text: ", drowning real signals in noise,",
        pattern: "drama",
        why: "A metaphor wedged between two numbers, for atmosphere.",
        instead: "The numbers carry it. Cut the metaphor."
      },
      {
        text: "our suite went from 48 minutes to minutes",
        pattern: "invented",
        why: "No new run time was given, so the model wrote around the gap.",
        instead: "Time it, or leave it out."
      }
    ]
  }
];
