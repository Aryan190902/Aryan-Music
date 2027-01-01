// Slows down repeated sign-in and sign-up attempts.
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

// Behind a host's proxy every visitor looks like the proxy, unless TRUST_PROXY says
// how many proxies to look past. Until then only the per-account limit applies.
const knowsVisitor = () => Number(process.env.TRUST_PROXY) > 0;

const limiter = (options) => rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { msg: 'Too many attempts. Please try again later.' },
    ...options,
});

const MINUTE = 60 * 1000;

module.exports = {
    // 10 failed tries for one account.
    loginLimit: limiter({
        windowMs: 15 * MINUTE,
        limit: 10,
        skipSuccessfulRequests: true,
        keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.username).toLowerCase()}`,
    }),
    // 50 failed tries from one visitor, across all accounts.
    guessingLimit: limiter({
        windowMs: 15 * MINUTE,
        limit: 50,
        skipSuccessfulRequests: true,
        skip: () => !knowsVisitor(),
    }),
    // 10 sign-ups from one visitor.
    signupLimit: limiter({
        windowMs: 60 * MINUTE,
        limit: 10,
        skip: () => !knowsVisitor(),
    }),
};
