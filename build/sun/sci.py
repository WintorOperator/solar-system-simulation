"""Read GOES science-quality flare summary files."""
import glob, h5py, datetime as dt
from common import *

def events():
    out = []
    for fn in sorted(glob.glob(DL + '/goes_sci/sci_xrsf-l2-flsum_g*.nc')):
        sat = int(fn.split('flsum_g')[1][:2])
        f = h5py.File(fn, 'r')
        units = f['time'].attrs['units'].decode()
        base = dt.datetime.fromisoformat(units.split('since ')[1].replace(' UTC', '').strip())
        t = f['time'][:] + (base - J2000).total_seconds(); st = f['status'][:]; flux = f['xrsb_flux'][:]; fid = f['flare_id'][:]; cl = f['flare_class'][:]
        ev = {}
        for i in range(len(t)):
            s = st[i].decode()
            e = ev.setdefault(int(fid[i]), {'sat': sat})
            if s == 'EVENT_START':
                e['start'] = float(t[i])
            elif s == 'EVENT_PEAK':
                e['peak'] = float(t[i]); e['flux'] = float(flux[i]); e['cls'] = cl[i].decode()
            elif s == 'EVENT_END':
                e['end'] = float(t[i])
        out += [e for e in ev.values() if 'peak' in e]
    return out

def when(sec):
    return J2000 + dt.timedelta(seconds=sec)
