from .bank import DIMS


def summarize(rows):
    scored = [x for x in rows if x['correct'] is not None]

    def average(group, field, scale=1):
        if group:
            return sum(x[field] for x in group)*scale/len(group)

    def difference(a,b):
        return None if a is None or b is None else a-b

    dimensions = []
    for d in DIMS:
        group = [x for x in scored if x['dim']==d]
        dimensions.append(dict(dimension=d, sample_count=len(group),
                               accuracy=average(group,'correct',100),
                               mean_confidence=average(group,'confidence')))
    accuracy = average(scored,'correct',100)
    confidence = average(scored,'confidence')
    brier = sum((x['confidence']/100-x['correct'])**2 for x in scored)
    return dict(accuracy=accuracy, mean_confidence=confidence, scored_count=len(scored),
                calibration_gap_pp=difference(confidence,accuracy), dimensions=dimensions,
                transfer_gap_pp=difference(dimensions[0]['accuracy'],dimensions[3]['accuracy']),
                brier_score=brier/len(scored) if scored else None)
