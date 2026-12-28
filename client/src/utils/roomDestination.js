// Only local Voxa room destinations are valid after authentication.
export function roomDestination(search) {
    const params = new URLSearchParams(search);
    const room = params.get('room');
    if (!/^[a-z0-9]{6}$/i.test(room || '')) return '/dashboard';
    const token = params.get('invite');
    return params.has('invite')
        ? '/join/' + room.toUpperCase() + '?invite=' + encodeURIComponent(token || '')
        : '/room/' + room.toUpperCase();
}
