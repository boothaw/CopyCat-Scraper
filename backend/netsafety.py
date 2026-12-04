"""SSRF protection: only fetch public internet addresses.

Every outbound request goes through safe_get(), which resolves the host,
refuses private/loopback/link-local/metadata addresses, and follows redirects
by hand so each hop is checked too.
"""

import ipaddress
import socket
from urllib.parse import urljoin, urlparse

import requests

MAX_REDIRECTS = 5


class UnsafeURLError(ValueError):
    pass


def _ip_is_public(ip: ipaddress._BaseAddress) -> bool:
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    return ip.is_global and not ip.is_multicast


def assert_safe_url(url: str) -> None:
    """Raise UnsafeURLError unless url is http(s) to a public address."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise UnsafeURLError("Only http and https URLs are allowed")
    host = parsed.hostname
    if not host:
        raise UnsafeURLError("URL has no host")
    try:
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
    except ValueError:
        raise UnsafeURLError("Bad port")
    try:
        infos = socket.getaddrinfo(host, port, proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        raise UnsafeURLError("Host does not resolve")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0].split("%", 1)[0])
        if not _ip_is_public(ip):
            raise UnsafeURLError("URL points to a private or reserved address")


def safe_get(url: str, **kwargs) -> requests.Response:
    """requests.get that checks the URL and every redirect target."""
    kwargs["allow_redirects"] = False
    for _ in range(MAX_REDIRECTS + 1):
        assert_safe_url(url)
        resp = requests.get(url, **kwargs)
        if resp.is_redirect and "location" in resp.headers:
            url = urljoin(url, resp.headers["location"])
            resp.close()
            continue
        return resp
    raise UnsafeURLError("Too many redirects")
