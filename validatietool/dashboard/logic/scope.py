"""Vaste publicatiescope van de federale presentatieversie.

De scope beperkt de zichtbare actset vóór alle gebruikersfilters: alleen acts van
één bestuursniveau waarvan het laatste opgeslagen verdict AB is. De actset ligt
vast op het laatste verdict, zodat een runfilter dezelfde acts toont en geen
andere acts binnenbrengt. Snapshots en caches blijven ongewijzigd en volledig.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class Scope:
    level: str
    ab_only: bool = True
    label: str = ''
    # Grafieken die in deze versie niet bestaan: niet in de catalogus, niet via de API.
    hidden_charts: frozenset = frozenset()

    def chart_visible(self,chart):
        return chart not in self.hidden_charts

    def sql(self,act='a'):
        """Predicaat op de act-alias; waarden als parameters."""
        pred=[act+'.level=?'];params=[self.level]
        if self.ab_only:
            pred.append('EXISTS(SELECT 1 FROM verdicts sv JOIN latest sl ON sl.act_id=sv.act_id AND sl.run_id=sv.run_id '
                        'WHERE sv.act_id='+act+'.act_id AND sv.ab=1)')
        return ' AND '.join(pred),params

    def as_dict(self):
        return {'level':self.level,'ab_only':self.ab_only,'label':self.label}


FEDERAL_AB=Scope('federal',True,'Federaal bestuursniveau · acts met administratieve lasten',
  hidden_charts=frozenset({
    'flow_ab',     # Informatiestromen · AB-bepalingen
    'actors',      # Letterlijke dragers en ontvangers
    'funnel',      # Van corpus naar accepted
    'io_year',     # IO-type per jaar
    'org',         # AB-acts per overheidsorgaan
    'domain',      # AB-acts per beleidsrubriek
    'level_io',    # Bestuursniveau en IO-type
    'data_items',  # Meest gevraagde datavelden
    'amended',     # Meest gewijzigde acts volgens lezers
    'eu_instruments', # EU-instrumenten volgens bronverwijzing
    'source',      # EU-bron en nationale bron
  }))
# Deze deployment toont uitsluitend federale AB-acts.
DEPLOYMENT_SCOPE=FEDERAL_AB
