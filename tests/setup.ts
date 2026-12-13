// Tests never use real keys. The hosting service runs the tests during a build with the live keys
// in its environment, so they are removed here before any test starts: no test may call a paid
// service, and the tests that check "AI off" behaviour must see it off.
delete process.env.ANTHROPIC_API_KEY;
delete process.env.ELEVENLABS_API_KEY;
