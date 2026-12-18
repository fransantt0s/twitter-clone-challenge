from rest_framework import authentication
from rest_framework.request import Request


class SessionAuthentication(authentication.SessionAuthentication):
    """DRF session auth that answers 401 (not 403) to unauthenticated requests.

    DRF only returns 401 when the authenticator provides a `WWW-Authenticate`
    header value; the SPA relies on 401 to tell "logged out" from "forbidden".
    """

    def authenticate_header(self, request: Request) -> str:
        return "Session"
