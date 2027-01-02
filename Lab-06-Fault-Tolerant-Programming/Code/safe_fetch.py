"""Task 3: fetch JSON from an API and survive network failures."""
import time
from typing import Any, Dict

import requests
from requests.exceptions import (ConnectionError, HTTPError,
                                 JSONDecodeError, Timeout)

JOKE_API = "https://official-joke-api.appspot.com/jokes/random"
RETRIES = 3
DELAY_SECONDS = 1
TIMEOUT_SECONDS = 5


def fallback_value() -> Dict[str, Any]:
    """Return the value used when every attempt has failed."""
    return {"status": "fallback", "data": None}


def safe_fetch(url: str, retries: int = RETRIES,
               delay: float = DELAY_SECONDS,
               timeout: float = TIMEOUT_SECONDS) -> Dict[str, Any]:
    """Fetch JSON from url, trying up to `retries` times."""
    for attempt in range(1, retries + 1):
        try:
            response = requests.get(url, timeout=timeout)
            response.raise_for_status()
            return {"status": "success", "data": response.json()}
        except Timeout:
            problem = "the request timed out"
        except ConnectionError:
            problem = "could not connect to the server"
        except HTTPError as error:
            problem = f"HTTP error {error.response.status_code}"
        except JSONDecodeError:
            problem = "the reply was not valid JSON"
        except requests.exceptions.RequestException as error:
            problem = f"request failed ({type(error).__name__})"

        print(f"  Attempt {attempt}/{retries} failed: {problem}")
        if attempt < retries:
            time.sleep(delay)

    print("  All attempts failed. Returning the fallback value.")
    return fallback_value()


if __name__ == "__main__":
    print(safe_fetch(JOKE_API))
