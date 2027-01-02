const JAR_WIDTH = 272;
const JAR_HEIGHT_SHARE = 0.35;
const CANDY_SHARE = 0.342;

export const bigCandySize = () => Math.min(JAR_WIDTH, window.innerHeight * JAR_HEIGHT_SHARE) * CANDY_SHARE;
