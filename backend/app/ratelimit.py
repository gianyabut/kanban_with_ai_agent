import threading
import time
from collections import defaultdict, deque


class AiRateLimiter:
    """Simple sliding-window rate limiter; thread-safe."""

    def __init__(self, max_calls: int = 20, period_seconds: float = 60.0) -> None:
        self.max_calls = max_calls
        self.period = period_seconds
        self._calls: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str) -> None:
        """Raise ValueError if the key has exceeded the rate limit."""
        now = time.monotonic()
        with self._lock:
            window = self._calls[key]
            while window and window[0] < now - self.period:
                window.popleft()
            if len(window) >= self.max_calls:
                raise ValueError(
                    f"Rate limit exceeded: max {self.max_calls} requests per {int(self.period)}s"
                )
            window.append(now)

    def reset(self, key: str | None = None) -> None:
        """Reset state. Pass key=None to clear all entries (useful in tests)."""
        with self._lock:
            if key is None:
                self._calls.clear()
            else:
                self._calls.pop(key, None)


ai_limiter = AiRateLimiter()
