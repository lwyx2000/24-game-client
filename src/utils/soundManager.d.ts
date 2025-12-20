declare class SoundManager {
    constructor();

    playSuccessSound(): void;
    playErrorSound(): void;
    toggleSound(enabled: boolean): void;
}

declare const soundManager: SoundManager;
export default soundManager;
